"""
SeeFood Local Worker
====================
Polls the Railway backend for pending orders, executes them using the local
browser agent (browser-use + auth_state.json cookies), and posts results back.

Setup
-----
1. Generate a worker token in the SeeFood UI (Payment step → "Generate worker token")
2. Create agents/.env with:
       WORKER_TOKEN=<token from UI>
       RAILWAY_URL=https://your-app.up.railway.app
       BROWSER_USE_API_KEY=<your key>
3. Run:  python agents/worker.py

The worker also reports which platforms you are logged into (based on
auth_state.json) so the UI can show "logged into DoorDash ✓".
"""

import asyncio
import json
import os
import time
from pathlib import Path

import httpx
from dotenv import load_dotenv

# ---------------------------------------------------------------------------
# Bootstrap
# ---------------------------------------------------------------------------

# Load agents/.env (where WORKER_TOKEN / RAILWAY_URL live)
_env_path = Path(__file__).parent / ".env"
load_dotenv(dotenv_path=_env_path)

WORKER_TOKEN = os.environ.get("WORKER_TOKEN", "")
RAILWAY_URL  = os.environ.get("RAILWAY_URL", "").rstrip("/")
POLL_INTERVAL = 5  # seconds between poll loops

if not WORKER_TOKEN:
    raise SystemExit("WORKER_TOKEN is not set. Add it to agents/.env")
if not RAILWAY_URL:
    raise SystemExit("RAILWAY_URL is not set. Add it to agents/.env")

HEADERS = {"Authorization": f"Bearer {WORKER_TOKEN}"}

# ---------------------------------------------------------------------------
# Import order agent (same directory)
# ---------------------------------------------------------------------------

import sys
sys.path.insert(0, str(Path(__file__).parent))

from order_agent import run_order_agent, OrderRequest, OrderItem  # noqa: E402


# ---------------------------------------------------------------------------
# Auth-state platform detection
# ---------------------------------------------------------------------------

_AUTH_STATE = Path(__file__).parent / "auth" / "auth_state.json"

PLATFORM_DOMAINS = {
    "doordash": "doordash.com",
    "ubereats":  "ubereats.com",
    "grubhub":   "grubhub.com",
}


def detect_authenticated_platforms() -> list[str]:
    """Return list of platforms the user appears to be logged into."""
    if not _AUTH_STATE.exists():
        return []
    try:
        with open(_AUTH_STATE, encoding="utf-8") as f:
            state = json.load(f)
        cookies = state.get("cookies", [])
        return [
            platform
            for platform, domain in PLATFORM_DOMAINS.items()
            if any(domain in c.get("domain", "") for c in cookies)
        ]
    except Exception:
        return []


# ---------------------------------------------------------------------------
# Worker loop
# ---------------------------------------------------------------------------

async def process_job(client: httpx.AsyncClient, job: dict) -> None:
    job_id = job["id"]
    card   = job["card"]

    print(f"[worker] Claiming job {job_id} — {job['platform']} / {job['restaurantName']}")

    # Mark as processing
    await client.post(f"{RAILWAY_URL}/api/worker/jobs/{job_id}/start", headers=HEADERS)

    # Build order request (card comes decrypted in the payload)
    items_raw = job.get("items", [])
    items = [
        OrderItem(
            name=i["name"],
            quantity=i.get("quantity", 1),
            special_instructions=i.get("customizations"),
        )
        for i in items_raw
    ]

    # Patch order_agent to accept pre-fetched card data instead of vault
    from order_agent import _build_task, OrderResult as AgentOrderResult
    from auth.browser_factory import make_browser, make_llm
    from auth.card_vault import PlaintextCard
    from browser_use import Agent

    plain_card = PlaintextCard(
        card_number=card["card_number"],
        cvv=card["cvv"],
        exp_month=card["exp_month"],
        exp_year=card["exp_year"],
        cardholder_name=card["cardholder_name"],
        billing_zip=card.get("billing_zip", ""),
        last4=card["last4"],
    )

    request = OrderRequest(
        platform=job["platform"],
        restaurant_name=job["restaurantName"],
        delivery_address=job["deliveryAddress"],
        items=items,
    )

    try:
        browser = make_browser()
        llm     = make_llm()
        agent   = Agent(
            task=_build_task(request, plain_card),
            llm=llm,
            browser=browser,
            output_model_schema=AgentOrderResult,
        )
        history = await agent.run()
        await browser.stop()

        raw = history.final_result()
        if raw:
            result = AgentOrderResult.model_validate_json(raw)
        else:
            result = AgentOrderResult(success=False, error="Agent returned no result")
    except Exception as exc:
        result = AgentOrderResult(success=False, error=str(exc))

    # Post result + update platform auth list
    platforms_auth = detect_authenticated_platforms()
    payload = {
        **result.model_dump(),
        "platforms_auth": platforms_auth,
    }

    resp = await client.post(
        f"{RAILWAY_URL}/api/worker/jobs/{job_id}/result",
        headers=HEADERS,
        json=payload,
    )
    print(f"[worker] Job {job_id} done — success={result.success} (HTTP {resp.status_code})")


async def main() -> None:
    print(f"[worker] Connected to {RAILWAY_URL}")
    platforms = detect_authenticated_platforms()
    print(f"[worker] Authenticated platforms: {platforms or ['(none detected)']}")

    async with httpx.AsyncClient(timeout=30) as client:
        while True:
            try:
                resp = await client.get(f"{RAILWAY_URL}/api/worker/jobs", headers=HEADERS)
                if resp.status_code == 401:
                    print("[worker] Invalid token — check WORKER_TOKEN in agents/.env")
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
