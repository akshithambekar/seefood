"""
DoorDash BrowserUse Agent
Scrapes restaurant listings and menu data from DoorDash without requiring an account.
"""

import asyncio
import json
from dotenv import load_dotenv
from browser_use import Agent, ChatBrowserUse
from schema import PlatformResults
from auth.browser_factory import make_browser

load_dotenv()


async def run_doordash_agent(
    location: str = "New York, NY",
    cuisine: str = "pizza",
    max_results: int = 5,
) -> PlatformResults:
    browser = make_browser()  # loads auth_state.json if present
    llm = ChatBrowserUse()             # uses BROWSER_USE_API_KEY from .env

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
    9. Click into the restaurant and find the top 3 most featured or popular menu items,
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
        browser=browser,
        output_model_schema=PlatformResults,
    )

    history = await agent.run()
    await browser.stop()

    raw = history.final_result()
    return PlatformResults.model_validate_json(raw) if raw else PlatformResults(
        platform="doordash", location=location, cuisine_searched=cuisine, restaurants=[]
    )


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="DoorDash BrowserUse Agent")
    parser.add_argument("--location", default="New York, NY", help="Search location")
    parser.add_argument("--cuisine", default="pizza", help="Cuisine type")
    parser.add_argument("--max-results", type=int, default=5, help="Max restaurants")
    args = parser.parse_args()

    result = asyncio.run(
        run_doordash_agent(
            location=args.location,
            cuisine=args.cuisine,
            max_results=args.max_results,
        )
    )
    print(json.dumps(result.model_dump(), indent=2))
