"""
Yelp BrowserUse Agent
Scrapes restaurant listings and reviews from Yelp without requiring an account.
"""

import asyncio
import json
from dotenv import load_dotenv
from browser_use import Agent, ChatBrowserUse
from schema import PlatformResults
from auth.browser_factory import make_browser

load_dotenv()


async def run_yelp_agent(
    location: str = "New York, NY",
    cuisine: str = "pizza",
    max_results: int = 5,
) -> PlatformResults:
    browser = make_browser()  # loads auth_state.json if present
    llm = ChatBrowserUse()             # uses BROWSER_USE_API_KEY from .env

    task = f"""
    Go to https://www.yelp.com and search for "{cuisine}" restaurants near "{location}".

    Steps:
    1. Enter "{cuisine}" in the "Find" field.
    2. Enter "{location}" in the "Near" field and click Search.
    3. For each of the first {max_results} restaurant results:
       - Restaurant name
       - Yelp star rating (number out of 5)
       - Number of reviews (integer)
       - Price range ("$", "$$", "$$$", "$$$$")
       - Cuisine / category tags (first one)
       - Neighbourhood or address snippet
       - Delivery / takeout labels as badges
       - Click into the restaurant page.
         Find up to 3 popular or highlighted menu items from the "Popular dishes"
         section or the menu tab, collecting name, price if shown, and description.
         Then go back to search results.

    Do NOT log in or create an account. Dismiss any login prompts.
    Do NOT click "Write a Review" or interact with review forms.

    Return the results as structured JSON matching this exact schema:
    {{
      "platform": "yelp",
      "location": "{location}",
      "cuisine_searched": "{cuisine}",
      "restaurants": [
        {{
          "name": "...",
          "rating": 4.5,
          "review_count": 890,
          "price_range": "$$",
          "cuisine": "...",
          "delivery_time_minutes": null,
          "delivery_fee": null,
          "address": "...",
          "badges": ["Delivery", "Takeout"],
          "top_items": [
            {{"name": "...", "price": "$16.00", "description": "..."}}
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
