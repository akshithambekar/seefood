"""
Grubhub BrowserUse Agent
Scrapes restaurant listings and menu data from Grubhub without requiring an account.
"""

import asyncio
import json
from dotenv import load_dotenv
from browser_use import Agent, ChatBrowserUse
from schema import PlatformResults
from auth.browser_factory import make_browser

load_dotenv()


async def run_grubhub_agent(
    location: str = "New York, NY",
    cuisine: str = "pizza",
    max_results: int = 5,
) -> PlatformResults:
    browser = make_browser()  # loads auth_state.json if present
    llm = ChatBrowserUse()             # uses BROWSER_USE_API_KEY from .env

    task = f"""
    Go to https://www.grubhub.com and search for {cuisine} restaurants near {location}.
    No login is required — browse as a guest.

    Steps:
    1. Enter the location "{location}" in the address/delivery field.
    2. Browse the restaurant listings that appear.
    3. For each of the first {max_results} restaurants:
       - Restaurant name
       - Star rating (number out of 5)
       - Number of reviews (integer)
       - Estimated delivery time in minutes (integer)
       - Minimum order amount (e.g. "$10.00") if shown
       - Delivery fee (e.g. "$2.49" or "Free")
       - Price range ("$", "$$", "$$$")
       - Cuisine category
       - Promotional tags (e.g. "Perks", "$0 delivery", "Popular")
       - Click into the restaurant, find the top 3 featured or popular items,
         collect name, price (e.g. "$11.99"), and short description if shown.
         Then go back to results.

    Return the results as structured JSON matching this exact schema:
    {{
      "platform": "grubhub",
      "location": "{location}",
      "cuisine_searched": "{cuisine}",
      "restaurants": [
        {{
          "name": "...",
          "rating": 4.5,
          "review_count": 210,
          "price_range": "$$",
          "cuisine": "...",
          "delivery_time_minutes": 30,
          "delivery_fee": "$2.49",
          "address": "...",
          "badges": ["Popular"],
          "top_items": [
            {{"name": "...", "price": "$11.99", "description": "..."}}
          ]
        }}
      ]
    }}

    Do NOT place an order or enter any personal information.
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
        platform="grubhub", location=location, cuisine_searched=cuisine, restaurants=[]
    )


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Grubhub BrowserUse Agent")
    parser.add_argument("--location", default="New York, NY", help="Search location")
    parser.add_argument("--cuisine", default="pizza", help="Cuisine type")
    parser.add_argument("--max-results", type=int, default=5, help="Max restaurants")
    args = parser.parse_args()

    result = asyncio.run(
        run_grubhub_agent(
            location=args.location,
            cuisine=args.cuisine,
            max_results=args.max_results,
        )
    )
    print(json.dumps(result.model_dump(), indent=2))
