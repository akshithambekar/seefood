"""
Run restaurant agents in parallel (or selectively) and output merged JSON.

Usage:
    python run_all_agents.py --location "Chicago, IL" --cuisine "sushi"
    python run_all_agents.py --platforms doordash yelp --cuisine "burgers"
    python run_all_agents.py --platforms general --cuisine "ramen"
"""

import asyncio
import argparse
import json
from dotenv import load_dotenv

load_dotenv()

from doordash_agent import run_doordash_agent
from grubhub_agent import run_grubhub_agent
from ubereats_agent import run_ubereats_agent
from google_restaurants_agent import run_google_restaurants_agent
from yelp_agent import run_yelp_agent
from general_agent import run_general_agent
from schema import PlatformResults

AGENTS = {
    "doordash": run_doordash_agent,
    "grubhub": run_grubhub_agent,
    "ubereats": run_ubereats_agent,
    "google": run_google_restaurants_agent,
    "yelp": run_yelp_agent,
    #"general": run_general_agent,
}


async def main(location: str, cuisine: str, platforms: list[str], max_results: int):
    per_platform: dict[str, PlatformResults] = {}

    for name in platforms:
        print(f"\n{'='*50}")
        print(f"  Queued {name.upper()} agent...")
        print(f"{'='*50}")

    async def _run_single(name: str):
        fn = AGENTS[name]
        result = await fn(
            location=location,
            cuisine=cuisine,
            max_results=max_results,
        )
        return name, result

    tasks = {name: asyncio.create_task(_run_single(name)) for name in platforms}
    results = await asyncio.gather(*tasks.values(), return_exceptions=True)

    for name, result in zip(tasks.keys(), results):
        if isinstance(result, Exception):
            print(f"[{name}] Error: {result}")
            continue
        _, platform_result = result
        per_platform[name] = platform_result
        print(f"[{name}] Done — {len(platform_result.restaurants)} restaurants found.")

    output = {
        "location": location,
        "cuisine_searched": cuisine,
        "platforms_scraped": platforms,
        "results_by_platform": {
            name: result.model_dump()
            for name, result in per_platform.items()
        },
    }

    print("\n\n===== AGGREGATED JSON OUTPUT =====")
    print(json.dumps(output, indent=2))
    return output


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Run restaurant BrowserUse agents")
    parser.add_argument("--location", default="New York, NY", help="Search location")
    parser.add_argument("--cuisine", default="pizza", help="Cuisine type")
    parser.add_argument(
        "--platforms",
        nargs="+",
        default=list(AGENTS.keys()),
        choices=list(AGENTS.keys()),
        help="Which platforms to run (default: all)",
    )
    parser.add_argument("--max-results", type=int, default=5, help="Max restaurants per platform")
    args = parser.parse_args()

    asyncio.run(
        main(
            location=args.location,
            cuisine=args.cuisine,
            platforms=args.platforms,
            max_results=args.max_results,
        )
    )
