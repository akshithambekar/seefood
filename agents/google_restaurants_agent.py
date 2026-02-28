"""
Google Restaurants BrowserUse Agent
Scrapes restaurant listings from Google Search / Google Maps without requiring an account.
"""

import asyncio
import json
from dotenv import load_dotenv
from browser_use import Agent, ChatBrowserUse
from schema import PlatformResults
from auth.browser_factory import make_browser

load_dotenv()


async def run_google_restaurants_agent(
    location: str = "New York, NY",
    cuisine: str = "pizza",
    max_results: int = 5,
) -> PlatformResults:
    browser = make_browser()  # loads auth_state.json if present
    llm = ChatBrowserUse()             # uses BROWSER_USE_API_KEY from .env

    task = f"""
    Open https://www.google.com and search for "{cuisine} restaurants in {location}".

    Google will show a "Local Pack" / map panel with restaurant cards at the top of results.
    If a "More places" or "View all" button is visible, click it to see the full list.

    For each of the first {max_results} restaurants:
    1. Restaurant name
    2. Google star rating (number out of 5)
    3. Total review count (integer)
    4. Price range ("$", "$$", "$$$", "$$$$")
    5. Cuisine / category label
    6. Address or neighbourhood
    7. Current open/closed status if shown
    8. Delivery/takeout options listed if any (use as badges)
    9. Click the restaurant to open its Google profile or Maps page.
       Find up to 3 popular dishes or menu highlights listed on the page,
       collecting name, price if shown, and a short description.
       Then go back to results.

    Do NOT sign into any Google account. Dismiss any "Sign in" prompts.

    Return the results as structured JSON matching this exact schema:
    {{
      "platform": "google",
      "location": "{location}",
      "cuisine_searched": "{cuisine}",
      "restaurants": [
        {{
          "name": "...",
          "rating": 4.6,
          "review_count": 1200,
          "price_range": "$$",
          "cuisine": "...",
          "delivery_time_minutes": null,
          "delivery_fee": null,
          "address": "...",
          "badges": ["Dine-in", "Takeout", "Delivery"],
          "top_items": [
            {{"name": "...", "price": "$15.00", "description": "..."}}
          ]
        }}
      ]
    }}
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
        platform="google", location=location, cuisine_searched=cuisine, restaurants=[]
    )


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Google Restaurants BrowserUse Agent")
    parser.add_argument("--location", default="New York, NY", help="Search location")
    parser.add_argument("--cuisine", default="pizza", help="Cuisine type")
    parser.add_argument("--max-results", type=int, default=5, help="Max restaurants")
    args = parser.parse_args()

    result = asyncio.run(
        run_google_restaurants_agent(
            location=args.location,
            cuisine=args.cuisine,
            max_results=args.max_results,
        )
    )
    print(json.dumps(result.model_dump(), indent=2))
