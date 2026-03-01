"""
Yelp BrowserUse Agent
Scrapes restaurant listings and review data from Yelp without requiring an account.
"""

import asyncio
import json
from dotenv import load_dotenv
from browser_use import Agent
from auth.browser_factory import make_browser, make_llm
from schema import PlatformResults

load_dotenv()


async def run_yelp_agent(
    location: str = "New York, NY",
    cuisine: str = "pizza",
    max_results: int = 2,
) -> PlatformResults:
    browser = make_browser()  # loads auth_state.json if present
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
        browser=browser,
        output_model_schema=PlatformResults,
    )

    history = await agent.run()
    await browser.stop()

    raw = history.final_result()
    return PlatformResults.model_validate_json(raw) if raw else PlatformResults(
        platform="yelp", location=location, cuisine_searched=cuisine, restaurants=[]
    )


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
