"""
Uber Eats BrowserUse Agent
Scrapes restaurant listings and menu data from Uber Eats without requiring an account.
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


async def run_ubereats_agent(
    location: str = "New York, NY",
    cuisine: str = "pizza",
    max_results: int = 1,
    no_items: int = 2,
) -> PlatformResults:
    browser_profile = make_browser_profile()
    llm = make_llm()

    task = f"""
    Go to https://www.ubereats.com and search for {cuisine} restaurants near {location}.
    No login is required — use the "Continue as guest" option if prompted.

    Steps:
    1. Enter "{location}" in the delivery address field.
    2. Search or browse for "{cuisine}".
    3. For each of the first {max_results} restaurant cards:
       - Restaurant name
       - Star rating (number out of 5)
       - Number of reviews (integer)
       - Estimated delivery time in minutes (integer)
       - Delivery fee (e.g. "$0.99" or "Free")
       - Price range ("$", "$$", "$$$")
       - Cuisine category
       - Any badges (e.g. "Top Eats", "Popular", discount banners)
       - Click into the restaurant, find the top {no_items} featured or popular items,
         collect name, price (e.g. "$14.99"), and short description if shown.
         Then go back to results.

    Return the results as structured JSON matching this exact schema:
    {{
      "platform": "ubereats",
      "location": "{location}",
      "cuisine_searched": "{cuisine}",
      "restaurants": [
        {{
          "name": "...",
          "rating": 4.8,
          "review_count": 540,
          "price_range": "$$",
          "cuisine": "...",
          "delivery_time_minutes": 20,
          "delivery_fee": "$0.99",
          "address": "...",
          "badges": ["Top Eats"],
          "top_items": [
            {{"name": "...", "price": "$14.99", "description": "..."}}
          ]
        }}
      ]
    }}

    Do NOT sign in, create an account, add items to a cart, or enter any personal information.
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

    return _extract_results(history, "ubereats")


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Uber Eats BrowserUse Agent")
    parser.add_argument("--location", default="New York, NY", help="Search location")
    parser.add_argument("--cuisine", default="pizza", help="Cuisine type")
    parser.add_argument("--max-results", type=int, default=5, help="Max restaurants")
    parser.add_argument("--no-items", type=int, default=2, help="Menu items per restaurant")
    args = parser.parse_args()

    result = asyncio.run(
        run_ubereats_agent(
            location=args.location,
            cuisine=args.cuisine,
            max_results=args.max_results,
            no_items=args.no_items,
        )
    )
    print(json.dumps(result.model_dump(), indent=2))
