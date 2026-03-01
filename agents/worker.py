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
import os
import sys
from pathlib import Path

import httpx
from dotenv import load_dotenv

# ---------------------------------------------------------------------------
# Bootstrap
# ---------------------------------------------------------------------------

_env_path = Path(__file__).parent / ".env"
load_dotenv(dotenv_path=_env_path)

WORKER_SECRET = os.environ.get("WORKER_SECRET", "")
WORKER_TOKEN  = os.environ.get("WORKER_TOKEN", "")
RAILWAY_URL   = os.environ.get("RAILWAY_URL", "").rstrip("/")
POLL_INTERVAL = 5  # seconds between poll loops

if WORKER_SECRET:
    AUTH_HEADER = f"Bearer {WORKER_SECRET}"
    print("[worker] Running in cloud mode (WORKER_SECRET)")
elif WORKER_TOKEN:
    AUTH_HEADER = f"Bearer {WORKER_TOKEN}"
    print("[worker] Running in local mode (WORKER_TOKEN)")
else:
    raise SystemExit("Neither WORKER_SECRET nor WORKER_TOKEN is set.")

if not RAILWAY_URL:
    raise SystemExit("RAILWAY_URL is not set.")

HEADERS = {"Authorization": AUTH_HEADER}

sys.path.insert(0, str(Path(__file__).parent))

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
    print(f"[worker] Health server listening on :{_HEALTH_PORT}", flush=True)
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
    card_raw = job["card"]
    creds    = job.get("platformCredentials")

    print(f"[worker] Claiming job {job_id} — {job['platform']} / {job['restaurantName']}")

    await client.post(
        f"{RAILWAY_URL}/api/worker/jobs/{job_id}/start",
        headers=HEADERS,
    )

    items = [
        OrderItem(
            name=i["name"],
            quantity=i.get("quantity", 1),
            special_instructions=i.get("customizations"),
        )
        for i in job.get("items", [])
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
        platform=job["platform"],
        restaurant_name=job["restaurantName"],
        delivery_address=job["deliveryAddress"],
        items=items,
    )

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
        history = await agent.run()

        raw = history.final_result()
        if raw:
            result = AgentOrderResult.model_validate_json(raw)
        else:
            result = AgentOrderResult(success=False, error="Agent returned no result")
    except Exception as exc:
        result = AgentOrderResult(success=False, error=str(exc))

    payload = result.model_dump()
    resp = await client.post(
        f"{RAILWAY_URL}/api/worker/jobs/{job_id}/result",
        headers=HEADERS,
        json=payload,
    )
    print(f"[worker] Job {job_id} done — success={result.success} (HTTP {resp.status_code})")


# ---------------------------------------------------------------------------
# Main loop
# ---------------------------------------------------------------------------

async def main() -> None:
    print(f"[worker] Connected to {RAILWAY_URL}")

    asyncio.create_task(health_server())
    await asyncio.sleep(0)  # yield so health_server starts listening before poll loop

    async with httpx.AsyncClient(timeout=30) as client:
        while True:
            try:
                resp = await client.get(
                    f"{RAILWAY_URL}/api/worker/jobs",
                    headers=HEADERS,
                )
                if resp.status_code == 401:
                    print("[worker] Invalid token — check WORKER_SECRET or WORKER_TOKEN")
                    break

                jobs = resp.json()
                if jobs:
                    await process_job(client, jobs[0])
                else:
                    print("[worker] No pending jobs — polling…", end="\r")

            except httpx.RequestError as exc:
                print(f"[worker] Network error: {exc} — retrying in {POLL_INTERVAL}s")

            await asyncio.sleep(POLL_INTERVAL)


if __name__ == "__main__":
    asyncio.run(main())
