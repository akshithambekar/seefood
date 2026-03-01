"""
One-shot order runner launched by the Next.js order API.

Reads ORDER_PAYLOAD JSON from env, executes run_order_agent(), and prints a
single JSON result line to stdout.
"""

import asyncio
import json
import os
import sys

from dotenv import load_dotenv

from order_agent import OrderRequest, run_order_agent


def _fatal(msg: str) -> None:
    print(msg, file=sys.stderr, flush=True)
    print(json.dumps({"success": False, "error": msg}), flush=True)
    raise SystemExit(1)


async def _main() -> None:
    load_dotenv()
    raw = os.environ.get("ORDER_PAYLOAD", "")
    if not raw:
        _fatal("ORDER_PAYLOAD env var is missing")

    try:
        payload = json.loads(raw)
    except Exception:
        _fatal("ORDER_PAYLOAD is not valid JSON")

    try:
        request = OrderRequest.model_validate(payload["request"])
    except Exception as exc:
        _fatal(f"Invalid order request payload: {exc}")

    creds = payload.get("platformCredentials")
    if creds is not None and not isinstance(creds, dict):
        creds = None

    result = await run_order_agent(request, creds)
    print(json.dumps(result.model_dump()), flush=True)


if __name__ == "__main__":
    asyncio.run(_main())
