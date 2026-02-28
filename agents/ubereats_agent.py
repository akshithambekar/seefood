"""
Uber Eats BrowserUse Agent
Scrapes restaurant listings and menu data from Uber Eats without requiring an account.
"""

import asyncio
import json
from dotenv import load_dotenv
from browser_use import Agent, ChatBrowserUse
from schema import PlatformResults
from auth.browser_factory import make_browser

load_dotenv()


async def run_ubereats_agent(
    location: str = "New York, NY",
    cuisine: str = "pizza",
    max_results: int = 5,
) -> PlatformResults:
    browser = make_browser()  # loads auth_state.json if present
    llm = ChatBrowserUse()             # uses BROWSER_USE_API_KEY from .env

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
       - Click into the restaurant, find the top 3 featured or popular items,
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
        browser=browser,
        output_model_schema=PlatformResults,
    )

    history = await agent.run()
    await browser.stop()

    raw = history.final_result()
    return PlatformResults.model_validate_json(raw) if raw else PlatformResults(
        platform="ubereats", location=location, cuisine_searched=cuisine, restaurants=[]
    )


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Uber Eats BrowserUse Agent")
    parser.add_argument("--location", default="New York, NY", help="Search location")
    parser.add_argument("--cuisine", default="pizza", help="Cuisine type")
    parser.add_argument("--max-results", type=int, default=5, help="Max restaurants")
    args = parser.parse_args()

    result = asyncio.run(
        run_ubereats_agent(
            location=args.location,
            cuisine=args.cuisine,
            max_results=args.max_results,
        )
    )
    print(json.dumps(result.model_dump(), indent=2))
