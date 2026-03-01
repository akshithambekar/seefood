"""
API-friendly search wrapper. All progress goes to stderr; only JSON to stdout.

Usage:
    python search_api.py --location "Chicago, IL" --cuisine "sushi"
    python search_api.py --location "NYC" --cuisine "pizza" --platforms doordash ubereats
"""

import asyncio
import argparse
import json
import sys
import os
import re
import logging
import contextvars
from io import StringIO
from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))
load_dotenv(os.path.join(os.path.dirname(__file__), "..", ".env.local"))

from doordash_agent import run_doordash_agent
from grubhub_agent import run_grubhub_agent
from ubereats_agent import run_ubereats_agent
from schema import PlatformResults

AGENTS = {
    "doordash": run_doordash_agent,
    "grubhub": run_grubhub_agent,
    "ubereats": run_ubereats_agent,
}

# ── Reasoning trace streaming ──────────────────────────────────────────────────

_ANSI_RE = re.compile(r"\x1b\[[0-9;]*[A-Za-z]")
_current_agent: contextvars.ContextVar[str] = contextvars.ContextVar("agent_name", default="")


class _TraceHandler(logging.Handler):
    """Forwards browser_use INFO logs to stderr as structured JSON, tagged with agent name."""

    def emit(self, record: logging.LogRecord) -> None:
        try:
            agent = _current_agent.get("")
            if not agent:
                return
            msg = _ANSI_RE.sub("", record.getMessage()).strip()
            if len(msg) < 4:
                return
            print(
                json.dumps({"type": "trace", "agent": agent, "message": msg}),
                file=sys.stderr,
                flush=True,
            )
        except Exception:
            pass


# Replace browser_use's default stderr handler with our tagged JSON handler
_bu_logger = logging.getLogger("browser_use")
_bu_logger.handlers = [_TraceHandler(level=logging.INFO)]

# ──────────────────────────────────────────────────────────────────────────────


async def search(location: str, cuisine: str, platforms: list[str], max_results: int):
    old_stdout = sys.stdout
    sys.stdout = StringIO()

    try:
        async def _run(name: str):
            token = _current_agent.set(name)
            try:
                fn = AGENTS[name]
                result = await fn(location=location, cuisine=cuisine, max_results=max_results)
                return name, result, None
            except Exception as exc:
                return name, None, f"{type(exc).__name__}: {exc}"
            finally:
                _current_agent.reset(token)

        tasks = [asyncio.create_task(_run(name)) for name in platforms]
        results = await asyncio.gather(*tasks)

        per_platform: dict[str, dict] = {}
        errors_by_platform: dict[str, str] = {}
        for name, platform_result, error in results:
            if error:
                errors_by_platform[name] = error
                print(f"[{name}] error: {error}", file=sys.stderr)
                continue
            per_platform[name] = platform_result.model_dump()
            print(f"[{name}] {len(platform_result.restaurants)} restaurants", file=sys.stderr)

        output = {
            "location": location,
            "cuisine_searched": cuisine,
            "results_by_platform": per_platform,
            "errors_by_platform": errors_by_platform,
        }
    finally:
        sys.stdout = old_stdout

    print(json.dumps(output))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--location", required=True)
    parser.add_argument("--cuisine", required=True)
    parser.add_argument("--platforms", nargs="+", default=list(AGENTS.keys()), choices=list(AGENTS.keys()))
    parser.add_argument("--max-results", type=int, default=3)
    args = parser.parse_args()

    asyncio.run(search(args.location, args.cuisine, args.platforms, args.max_results))
