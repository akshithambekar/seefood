"""
SeeFood Cloud/Local Worker
==========================
Polls the Railway backend for pending orders, executes them using browser-use,
and posts results back.

Supports two auth modes:
  Cloud worker  — set WORKER_SECRET (same value as server env var)
  Local worker  — set WORKER_TOKEN (generated in the SeeFood UI)

Setup (cloud, Railway service)
-------------------------------
Set these env vars in Railway (worker service):
  WORKER_SECRET=<same value as web service>
  RAILWAY_URL=https://your-app.up.railway.app
  BROWSER_USE_API_KEY=<your key>

Setup (local)
-------------
1. Generate a worker token in the SeeFood UI (Payment step → "Generate worker token")
2. Create agents/.env with:
       WORKER_TOKEN=<token from UI>
       RAILWAY_URL=https://your-app.up.railway.app
       BROWSER_USE_API_KEY=<your key>
3. Run:  python agents/worker.py
"""

import asyncio
import logging
import os
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

import httpx
from dotenv import load_dotenv

_ANSI_RE = re.compile(r"\x1b\[[0-9;]*[A-Za-z]")

# ---------------------------------------------------------------------------
# Bootstrap
# ---------------------------------------------------------------------------

_env_path = Path(__file__).parent / ".env"
load_dotenv(dotenv_path=_env_path)

WORKER_SECRET = os.environ.get("WORKER_SECRET", "")
WORKER_TOKEN  = os.environ.get("WORKER_TOKEN", "")
RAILWAY_URL   = os.environ.get("RAILWAY_URL", "").rstrip("/")
POLL_INTERVAL = 5  # seconds between poll loops

# ---------------------------------------------------------------------------
# Logging helpers
# ---------------------------------------------------------------------------

def _now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")

def log(level: str, msg: str) -> None:
    """Emit a timestamped log line to stdout."""
    print(f"[{_now()}] [{level}] {msg}", flush=True)

def log_info(msg: str)    -> None: log("INFO ", msg)
def log_ok(msg: str)      -> None: log("OK   ", msg)
def log_warn(msg: str)    -> None: log("WARN ", msg)
def log_error(msg: str)   -> None: log("ERROR", msg)
def log_job(msg: str)     -> None: log("JOB  ", msg)
def log_poll(msg: str)    -> None: log("POLL ", msg)

# ---------------------------------------------------------------------------
# Startup — determine mode
# ---------------------------------------------------------------------------

if WORKER_SECRET:
    AUTH_HEADER  = f"Bearer {WORKER_SECRET}"
    WORKER_MODE  = "CLOUD"
elif WORKER_TOKEN:
    AUTH_HEADER  = f"Bearer {WORKER_TOKEN}"
    WORKER_MODE  = "LOCAL"
else:
    print("=" * 60, flush=True)
    print("  FATAL: Neither WORKER_SECRET nor WORKER_TOKEN is set.", flush=True)
    print("  Set one of these in agents/.env before starting.", flush=True)
    print("=" * 60, flush=True)
    raise SystemExit(1)

if not RAILWAY_URL:
    print("=" * 60, flush=True)
    print("  FATAL: RAILWAY_URL is not set in agents/.env", flush=True)
    print("=" * 60, flush=True)
    raise SystemExit(1)

HEADERS = {"Authorization": AUTH_HEADER}

sys.path.insert(0, str(Path(__file__).parent))

# Print startup banner
print("", flush=True)
print("=" * 60, flush=True)
print(f"  SeeFood Worker  —  mode: {WORKER_MODE}", flush=True)
print(f"  Backend : {RAILWAY_URL}", flush=True)
if WORKER_MODE == "CLOUD":
    print("  Auth    : WORKER_SECRET (cloud — processes any user's orders)", flush=True)
else:
    print("  Auth    : WORKER_TOKEN  (local  — processes your own orders only)", flush=True)
print(f"  Poll    : every {POLL_INTERVAL}s", flush=True)
print("=" * 60, flush=True)
print("", flush=True)

# ---------------------------------------------------------------------------
# Health server (starts before any heavy imports so Railway health check passes)
# ---------------------------------------------------------------------------

_HEALTH_PORT = int(os.environ.get("PORT", "8080"))


async def health_server() -> None:
    """Minimal HTTP server so Railway health checks pass."""
    async def handle(reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> None:
        await reader.read(1024)
        writer.write(b"HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: 10\r\n\r\n{\"ok\":true}")
        await writer.drain()
        writer.close()

    server = await asyncio.start_server(handle, "0.0.0.0", _HEALTH_PORT)
    log_info(f"Health server listening on :{_HEALTH_PORT}")
    async with server:
        await server.serve_forever()

# ---------------------------------------------------------------------------
# Task builder that prepends login when credentials are supplied
# ---------------------------------------------------------------------------

PLATFORM_URLS = {
    "doordash": "https://www.doordash.com",
    "ubereats":  "https://www.ubereats.com",
    "grubhub":   "https://www.grubhub.com",
}


def _build_task_with_login(request, card, platform_creds):
    """Build the agent task, prepending a login section when credentials are available."""
    from order_agent import _build_task
    base_task = _build_task(request, card)

    if not platform_creds:
        return base_task

    platform_url = PLATFORM_URLS.get(request.platform, "")
    login_block = f"""
=== STEP 0: LOGIN ===
Before placing the order, log into {platform_url}:
  Email    : {platform_creds['email']}
  Password : {platform_creds['password']}
Complete any CAPTCHA or verification prompts before proceeding.
Once logged in successfully, continue with the order steps below.

"""
    lines = base_task.split("\n", 1)
    return lines[0] + "\n" + login_block + (lines[1] if len(lines) > 1 else "")


# ---------------------------------------------------------------------------
# Job processor
# ---------------------------------------------------------------------------

async def process_job(client: httpx.AsyncClient, job: dict) -> None:
    # Lazy-import all heavy deps here so the health server starts first
    from order_agent import OrderResult as AgentOrderResult, OrderRequest, OrderItem
    from auth.browser_factory import make_browser_profile, make_llm
    from auth.card_vault import PlaintextCard
    from browser_use import Agent

    job_id   = job["id"]
    platform = job["platform"]
    rest     = job["restaurantName"]
    items    = job.get("items", [])
    card_raw = job["card"]
    creds    = job.get("platformCredentials")

    log_job(f"──────────────────────────────────────────────")
    log_job(f"CLAIM  id={job_id}")
    log_job(f"       platform={platform}  restaurant=\"{rest}\"")
    log_job(f"       items={len(items)}  credentials={'yes' if creds else 'no'}  card=****{card_raw.get('last4','????')}")

    # Mark as processing
    start_resp = await client.post(
        f"{RAILWAY_URL}/api/worker/jobs/{job_id}/start",
        headers=HEADERS,
    )
    if start_resp.status_code != 200:
        log_warn(f"       /start returned HTTP {start_resp.status_code} — continuing anyway")
    else:
        log_job(f"       → status set to 'processing'")

    # Build objects
    order_items = [
        OrderItem(
            name=i["name"],
            quantity=i.get("quantity", 1),
            special_instructions=i.get("customizations"),
        )
        for i in items
    ]

    plain_card = PlaintextCard(
        card_number=card_raw["card_number"],
        cvv=card_raw["cvv"],
        exp_month=card_raw["exp_month"],
        exp_year=card_raw["exp_year"],
        cardholder_name=card_raw["cardholder_name"],
        billing_zip=card_raw.get("billing_zip", ""),
        last4=card_raw["last4"],
    )

    request_obj = OrderRequest(
        platform=platform,
        restaurant_name=rest,
        delivery_address=job["deliveryAddress"],
        items=order_items,
    )

    log_job(f"EXECUTE browser-use agent starting…")

    # ── Log streaming setup ─────────────────────────────────────────────────
    # Two complementary sources:
    #  1. browser_use Python logger (INFO+) — session lifecycle, errors, retries
    #  2. Agent step callbacks — fired after every agent action; gives rich
    #     "what the agent just did" messages even in bu-1-0 cloud mode.
    _log_buf: list[str] = []

    def _push(msg: str) -> None:
        cleaned = _ANSI_RE.sub("", msg).strip()
        if len(cleaned) >= 4:
            _log_buf.append(cleaned)

    class _StreamHandler(logging.Handler):
        def emit(self, record: logging.LogRecord) -> None:
            try:
                _push(record.getMessage())
            except Exception:
                pass

    _handler = _StreamHandler(level=logging.INFO)
    _bu_logger = logging.getLogger("browser_use")
    _prev_level = _bu_logger.level
    _bu_logger.setLevel(logging.INFO)   # ensure INFO records aren't filtered
    _bu_logger.addHandler(_handler)

    async def _flush_logs() -> None:
        while True:
            await asyncio.sleep(2)
            if _log_buf:
                batch = _log_buf[:]
                del _log_buf[:]
                try:
                    await client.post(
                        f"{RAILWAY_URL}/api/worker/jobs/{job_id}/log",
                        headers=HEADERS,
                        json={"lines": batch},
                        timeout=5,
                    )
                except Exception:
                    pass  # non-fatal — logs are best-effort

    flush_task = asyncio.create_task(_flush_logs())
    # ────────────────────────────────────────────────────────────────────────

    # Step callback: fired by browser_use after every completed action.
    # Works in both local and bu-1-0 cloud mode.
    _live_url_sent = False

    def _on_step(step_info=None) -> None:
        nonlocal _live_url_sent
        try:
            if step_info is None:
                return
            # AgentStepInfo / AgentOutput — pull out a human-readable summary
            action = getattr(step_info, "model_output", None) or getattr(step_info, "action", None)
            thought = None
            act_str = None
            if action:
                thought = getattr(action, "current_state", None)
                if thought:
                    thought = getattr(thought, "thought", None) or getattr(thought, "next_goal", None)
                acts = getattr(action, "action", None)
                if acts and isinstance(acts, list) and acts:
                    act_str = str(acts[0])
            if thought:
                _push(f"🤔 {thought}")
            if act_str:
                _push(f"▶ {act_str}")
        except Exception:
            pass

        # Extract live view URL from the agent's browser session (best-effort, once)
        if not _live_url_sent:
            try:
                session = getattr(agent, "browser_session", None)
                live_url = getattr(session, "live_url", None)
                if live_url:
                    asyncio.create_task(
                        client.post(
                            f"{RAILWAY_URL}/api/worker/jobs/{job_id}/live-url",
                            headers=HEADERS,
                            json={"url": live_url},
                            timeout=5,
                        )
                    )
                    _live_url_sent = True
                    log_job(f"       → live view URL registered")
            except Exception:
                pass  # non-fatal — live preview is best-effort

    try:
        profile = make_browser_profile()
        llm     = make_llm()
        task    = _build_task_with_login(request_obj, plain_card, creds)

        agent = Agent(
            task=task,
            llm=llm,
            browser_profile=profile,
            output_model_schema=AgentOrderResult,
        )

        # Register step callback if the Agent supports it
        try:
            agent.register_new_step_callback(_on_step)
        except AttributeError:
            pass  # older browser_use version without callbacks

        history = await agent.run()

        raw = history.final_result()
        if raw:
            result = AgentOrderResult.model_validate_json(raw)
        else:
            result = AgentOrderResult(success=False, error="Agent returned no result")
    except Exception as exc:
        log_error(f"       Agent raised exception: {exc}")
        result = AgentOrderResult(success=False, error=str(exc))
    finally:
        # Stop background flusher and do a final log flush
        flush_task.cancel()
        _bu_logger.removeHandler(_handler)
        _bu_logger.setLevel(_prev_level)  # restore original level
        if _log_buf:
            try:
                await client.post(
                    f"{RAILWAY_URL}/api/worker/jobs/{job_id}/log",
                    headers=HEADERS,
                    json={"lines": _log_buf[:]},
                    timeout=5,
                )
            except Exception:
                pass

    # Post result
    payload = result.model_dump()
    resp = await client.post(
        f"{RAILWAY_URL}/api/worker/jobs/{job_id}/result",
        headers=HEADERS,
        json=payload,
    )

    if result.success:
        log_ok(
            f"DONE   id={job_id}  ✓ success"
            + (f"  order_id={result.order_id}" if result.order_id else "")
            + (f"  total={result.total_charged}" if result.total_charged else "")
            + (f"  eta={result.estimated_delivery_minutes}min" if result.estimated_delivery_minutes else "")
            + f"  (HTTP {resp.status_code})"
        )
    else:
        log_error(
            f"DONE   id={job_id}  ✗ failed"
            + (f"  error=\"{result.error}\"" if result.error else "")
            + f"  (HTTP {resp.status_code})"
        )
    log_job(f"──────────────────────────────────────────────")


# ---------------------------------------------------------------------------
# Main loop
# ---------------------------------------------------------------------------

async def main() -> None:
    asyncio.create_task(health_server())
    await asyncio.sleep(0)  # yield so health_server starts listening before poll loop

    log_info(f"Poll loop started — {WORKER_MODE} mode — target: {RAILWAY_URL}")

    _idle_dots = 0

    async with httpx.AsyncClient(timeout=30) as client:
        while True:
            try:
                resp = await client.get(
                    f"{RAILWAY_URL}/api/worker/jobs",
                    headers=HEADERS,
                )

                if resp.status_code == 401:
                    log_error(
                        "UNAUTHORIZED — token rejected by server.\n"
                        "  Cloud mode: check that WORKER_SECRET matches the server's env var.\n"
                        "  Local mode: regenerate your WORKER_TOKEN in the SeeFood UI."
                    )
                    break

                if resp.status_code == 503:
                    log_warn(
                        "CLOUD AGENTS DISABLED (503) — server has NEXT_PUBLIC_CLOUD_AGENTS_ENABLED=false.\n"
                        f"  This {WORKER_MODE} worker cannot claim jobs while cloud agents are off.\n"
                        "  Switch to a local WORKER_TOKEN, or enable cloud agents on the server."
                    )
                    # Back off longer before retrying
                    await asyncio.sleep(30)
                    continue

                if resp.status_code != 200:
                    log_warn(f"Unexpected HTTP {resp.status_code} from /api/worker/jobs — retrying in {POLL_INTERVAL}s")
                    await asyncio.sleep(POLL_INTERVAL)
                    continue

                jobs = resp.json()
                if jobs:
                    _idle_dots = 0
                    await process_job(client, jobs[0])
                else:
                    _idle_dots += 1
                    # Print a live dot every 6 polls (~30s) so logs aren't flooded
                    if _idle_dots % 6 == 1:
                        log_poll(f"No pending jobs ({WORKER_MODE}) — waiting…")

            except httpx.RequestError as exc:
                log_error(f"Network error: {exc} — retrying in {POLL_INTERVAL}s")

            await asyncio.sleep(POLL_INTERVAL)


if __name__ == "__main__":
    asyncio.run(main())
