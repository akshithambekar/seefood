"""
General Restaurant Research BrowserUse Agent

Not tied to any single platform. Given a location and cuisine, the agent
searches across multiple public sources to build a richer picture:
  - TripAdvisor
  - OpenTable
  - Eater city guides
  - Reddit community recommendations
  - Google (food blogs: Timeout, Infatuation, Thrillist)

No accounts required on any source.
"""

import asyncio
import json
from dotenv import load_dotenv
from browser_use import Agent, ChatBrowserUse
from schema import PlatformResults
from auth.browser_factory import make_browser

load_dotenv()

SOURCES = {
    "tripadvisor": "https://www.tripadvisor.com",
    "opentable": "https://www.opentable.com",
    "eater": "https://www.eater.com",
    "reddit": "https://www.reddit.com",
    "google_blogs": "https://www.google.com",
}


async def run_general_agent(
    location: str = "New York, NY",
    cuisine: str = "pizza",
    max_results: int = 5,
    sources: list[str] | None = None,
) -> PlatformResults:
    """
    Research restaurants across multiple non-delivery platforms.

    Args:
        location:    City or neighborhood to search in.
        cuisine:     Type of food or a specific dish to look for.
        max_results: How many restaurants to surface per source.
        sources:     Subset of sources to use. Defaults to all.
                     Options: tripadvisor, opentable, eater, reddit, google_blogs

    Returns:
        PlatformResults with deduplicated, cross-referenced restaurants.
    """
    if sources is None:
        sources = list(SOURCES.keys())

    browser = make_browser()  # loads auth_state.json if present
    llm = ChatBrowserUse()             # uses BROWSER_USE_API_KEY from .env

    source_instructions = _build_source_instructions(location, cuisine, max_results, sources)

    task = f"""
    You are a restaurant research agent. Gather information about {cuisine} restaurants
    in {location} from multiple public sources listed below.

    Work through each source ONE AT A TIME. Collect data, then move to the next.
    Do NOT sign in or create accounts anywhere. Dismiss any login/signup prompts.
    Do NOT make reservations or submit forms with personal data.

    {source_instructions}

    After visiting all sources, deduplicate by restaurant name and produce a single
    consolidated list of the top {max_results} restaurants overall.
    Prioritise restaurants that appeared on multiple sources.
    For each restaurant, aggregate the best data available across sources:
    - Use the highest review count and most detailed rating found
    - Combine badges/accolades from all sources
    - Include up to 3 top menu items with name, price if found, and description

    Return the results as structured JSON matching this exact schema:
    {{
      "platform": "general",
      "location": "{location}",
      "cuisine_searched": "{cuisine}",
      "restaurants": [
        {{
          "name": "...",
          "rating": 4.7,
          "review_count": 2100,
          "price_range": "$$",
          "cuisine": "...",
          "delivery_time_minutes": null,
          "delivery_fee": null,
          "address": "...",
          "badges": ["Eater Essential", "Top Pick - Reddit", "TripAdvisor Travellers Choice"],
          "top_items": [
            {{"name": "...", "price": "$18.00", "description": "..."}}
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
        platform="general", location=location, cuisine_searched=cuisine, restaurants=[]
    )


def _build_source_instructions(
    location: str,
    cuisine: str,
    max_results: int,
    sources: list[str],
) -> str:
    instructions = []

    if "tripadvisor" in sources:
        instructions.append(f"""
--- SOURCE: TripAdvisor ---
URL: https://www.tripadvisor.com/Search?q={cuisine}+restaurants+{location}
For the top {max_results} results collect: name, rating, review count, price range,
cuisine tags, address, and any awards or badges shown.
Click each to find popular dishes with prices if listed.
""")

    if "opentable" in sources:
        instructions.append(f"""
--- SOURCE: OpenTable ---
URL: https://www.opentable.com/s/?covers=2&term={cuisine}&metroId=&regionIds=&locale=en-US
Search for "{cuisine}" near "{location}".
For the top {max_results} results collect: name, rating, review count, price range,
cuisine, address, and reservation availability as a badge.
Click each to find highlighted menu items with prices.
""")

    if "eater" in sources:
        instructions.append(f"""
--- SOURCE: Eater City Guide ---
Go to https://www.eater.com and search for "{location} best {cuisine}".
Open the most relevant article. For each restaurant mentioned collect:
name, any rating or accolade given by the author, address, cuisine,
and any dishes specifically called out with prices.
Tag each with the badge "Eater Essential" or the article title.
""")

    if "reddit" in sources:
        instructions.append(f"""
--- SOURCE: Reddit ---
Go to https://www.reddit.com/search/?q={cuisine}+restaurants+{location}&sort=top
Open the top 2 most upvoted posts. From the comments collect the most recommended
restaurant names, any dishes mentioned, and community consensus.
Tag each with badge "Reddit Community Pick".
""")

    if "google_blogs" in sources:
        instructions.append(f"""
--- SOURCE: Google (Food Blogs) ---
Go to https://www.google.com and search:
best {cuisine} restaurants {location} site:timeout.com OR site:infatuation.com OR site:thrillist.com
Open the first non-delivery result. Collect each restaurant listed with its
description, any dishes or prices mentioned.
Tag each with the publication name as a badge (e.g. "Timeout Pick").
""")

    return "\n".join(instructions)


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="General Restaurant Research Agent")
    parser.add_argument("--location", default="New York, NY", help="Search location")
    parser.add_argument("--cuisine", default="pizza", help="Cuisine type")
    parser.add_argument("--max-results", type=int, default=5, help="Max restaurants per source")
    parser.add_argument(
        "--sources",
        nargs="+",
        default=None,
        choices=list(SOURCES.keys()),
        help="Sources to use (default: all). Options: tripadvisor opentable eater reddit google_blogs",
    )
    args = parser.parse_args()

    result = asyncio.run(
        run_general_agent(
            location=args.location,
            cuisine=args.cuisine,
            max_results=args.max_results,
            sources=args.sources,
        )
    )
    print(json.dumps(result.model_dump(), indent=2))
