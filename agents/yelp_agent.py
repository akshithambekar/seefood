"""
Yelp BrowserUse Agent
Scrapes restaurant listings and review data from Yelp without requiring an account.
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


async def run_yelp_agent(
    location: str = "New York, NY",
    cuisine: str = "pizza",
    max_results: int = 2,
) -> PlatformResults:
    browser_profile = make_browser_profile()
    llm = make_llm()

    task = f"""
    Go to https://www.yelp.com and search for {cuisine} restaurants near {location}.
    No login is required — browse as a guest.

    Steps:
    1. Enter "{cuisine}" in the search field and "{location}" in the location field.
    2. Browse the restaurant listings that appear.
    3. For each of the first {max_results} restaurants:
       - Restaurant name
       - Star rating (number out of 5, e.g. 4.5)
       - Number of reviews (integer)
       - Price range ("$", "$$", "$$$", "$$$$")
       - Cuisine category
       - Neighborhood or address
       - Any badges or highlights shown (e.g. "Open Now", "Claimed", "Popular", discount offers)
       - Click into the restaurant, find the top 3 most-reviewed or highlighted menu items
         from the "Popular dishes" or menu section, collecting each item's name, price if shown,
         and short description if available. Then go back to results.

    Return the results as structured JSON matching this exact schema:
    {{
      "platform": "yelp",
      "location": "{location}",
      "cuisine_searched": "{cuisine}",
      "restaurants": [
        {{
          "name": "...",
          "rating": 4.5,
          "review_count": 850,
          "price_range": "$$",
          "cuisine": "...",
          "delivery_time_minutes": null,
          "delivery_fee": null,
          "address": "...",
          "badges": ["Open Now"],
          "top_items": [
            {{"name": "...", "price": "$12.99", "description": "..."}}
          ]
        }}
      ]
    }}

    Do NOT write a review, create an account, or enter any personal information.
    """

    agent = Agent(
        task=task,
        llm=llm,
        browser_profile=browser_profile,
        flash_mode=True,
        extend_system_message=SPEED_PROMPT,
        output_model_schema=PlatformResults,
    )

    history = await agent.run()

    return _extract_results(history, "yelp")


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Yelp BrowserUse Agent")
    parser.add_argument("--location", default="New York, NY", help="Search location")
    parser.add_argument("--cuisine", default="pizza", help="Cuisine type")
    parser.add_argument("--max-results", type=int, default=5, help="Max restaurants")
    args = parser.parse_args()

    result = asyncio.run(
        run_yelp_agent(
            location=args.location,
            cuisine=args.cuisine,
            max_results=args.max_results,
        )
    )
    print(json.dumps(result.model_dump(), indent=2))
