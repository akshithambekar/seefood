"""
DoorDash BrowserUse Agent
Scrapes restaurant listings and menu data from DoorDash without requiring an account.
"""

import asyncio
import json
from dotenv import load_dotenv
from browser_use import Agent
from auth.browser_factory import make_browser_profile, make_llm
from schema import PlatformResults

load_dotenv()

SPEED_PROMPT = (
    "Be extremely concise. Get to the goal as fast as possible. "
    "Use multi-action sequences whenever possible to reduce steps."
)


def _extract_results(history, platform: str) -> PlatformResults:
    structured = getattr(history, "structured_output", None)
    if structured is not None:
        if isinstance(structured, PlatformResults):
            return structured
        return PlatformResults.model_validate(structured)

    raw = history.final_result()
    if raw:
        return PlatformResults.model_validate_json(raw)

    has_errors = False
    steps = "unknown"
    try:
        has_errors = bool(history.has_errors())
    except Exception:
        pass
    try:
        steps = str(history.number_of_steps())
    except Exception:
        pass

    raise RuntimeError(
        f"{platform} agent returned no structured output "
        f"(structured_output and final_result were empty; steps={steps}; has_errors={has_errors})."
    )


async def run_doordash_agent(
    location: str = "New York, NY",
    cuisine: str = "pizza",
    max_results: int = 1,
    no_items: int = 2,
) -> PlatformResults:
    browser_profile = make_browser_profile()
    llm = make_llm()

    task = f"""
    Go to https://www.doordash.com and search for {cuisine} restaurants near {location}.
    No login is required — browse as a guest.

    For each of the first {max_results} restaurants listed:
    1. Restaurant name
    2. Star rating (number out of 5, e.g. 4.7)
    3. Number of reviews (integer)
    4. Estimated delivery time in minutes (integer only, e.g. 25)
    5. Delivery fee (e.g. "$1.99" or "Free")
    6. Price range ("$", "$$", "$$$")
    7. Cuisine category
    8. Any badges shown on the card (e.g. "Top Rated", "Most Liked")
    9. Click into the restaurant and find the top {no_items} most featured or popular menu items,
       collecting each item's name, price (e.g. "$13.99"), and a short description if shown.
       Then go back to the results list.

    Return the results as structured JSON matching this exact schema:
    {{
      "platform": "doordash",
      "location": "{location}",
      "cuisine_searched": "{cuisine}",
      "restaurants": [
        {{
          "name": "...",
          "rating": 4.7,
          "review_count": 320,
          "price_range": "$$",
          "cuisine": "...",
          "delivery_time_minutes": 25,
          "delivery_fee": "$1.99",
          "address": "...",
          "badges": ["Top Rated"],
          "top_items": [
            {{"name": "...", "price": "$13.99", "description": "..."}}
          ]
        }}
      ]
    }}

    Do NOT add items to a cart or provide any personal information.
    """

    agent = Agent(
        task=task,
        llm=llm,
        browser_profile=browser_profile,
        flash_mode=True,
        extend_system_message=SPEED_PROMPT,
        output_model_schema=PlatformResults,
        max_failures=3,
    )

    history = await agent.run()
    return _extract_results(history, "doordash")


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="DoorDash BrowserUse Agent")
    parser.add_argument("--location", default="New York, NY", help="Search location")
    parser.add_argument("--cuisine", default="pizza", help="Cuisine type")
    parser.add_argument("--max-results", type=int, default=5, help="Max restaurants")
    parser.add_argument("--no-items", type=int, default=2, help="Menu items per restaurant")
    args = parser.parse_args()

    result = asyncio.run(
        run_doordash_agent(
            location=args.location,
            cuisine=args.cuisine,
            max_results=args.max_results,
            no_items=args.no_items,
        )
    )
    print(json.dumps(result.model_dump(), indent=2))
