# Restaurant Platform BrowserUse Agents

These agents use [BrowserUse](https://github.com/browser-use/browser-use) to autonomously browse five restaurant platforms and collect publicly available data — no accounts required.

---

## How It Works

Each agent follows the same pattern:

```
.env  →  load_dotenv()  →  ChatBrowserUse (LLM)  →  BrowserUse Agent  →  Browser
                                                          ↓
                                               Natural language task prompt
                                                          ↓
                                         Agent navigates, reads, and returns data
```

1. **`load_dotenv()`** reads `BROWSER_USE_API_KEY` from your local `.env` file.
2. A **`Browser`** instance is created (visible by default, headless optional).
3. **`ChatBrowserUse()`** connects to the BrowserUse cloud — your credits are billed here, no separate LLM API key needed.
4. A **`BrowserUse Agent`** receives a natural language task describing exactly what to find on the target site.
5. The agent autonomously navigates, handles pop-ups/login prompts, and returns structured results.

---

## Files

| File | Platform | URL |
|---|---|---|
| `doordash_agent.py` | DoorDash | doordash.com |
| `grubhub_agent.py` | Grubhub | grubhub.com |
| `ubereats_agent.py` | Uber Eats | ubereats.com |
| `google_restaurants_agent.py` | Google Search / Maps | google.com |
| `yelp_agent.py` | Yelp | yelp.com |
| `run_all_agents.py` | Orchestrator — runs any or all of the above | — |

---

## Setup

### 1. Install dependencies

```bash
pip install -r agents/requirements.txt
```

This installs:
- `browser-use` — the AI browser automation framework (includes `ChatBrowserUse`)
- `python-dotenv` — reads your `.env` file

### 2. Create your `.env` file

```bash
cp agents/.env.example agents/.env
```

Then open `agents/.env` and paste your BrowserUse API key (get one at cloud.browser-use.com):

```
BROWSER_USE_API_KEY=bu-...
```

The root `.gitignore` already covers `.env*` so this file will never be committed.

---

## Running Agents

### Run a single agent

Every agent file is a standalone script. Arguments are the same across all five:

```bash
python agents/doordash_agent.py --location "Chicago, IL" --cuisine "sushi"
python agents/grubhub_agent.py  --location "Austin, TX"  --cuisine "tacos"
python agents/ubereats_agent.py --location "Seattle, WA" --cuisine "ramen"
python agents/google_restaurants_agent.py --location "Miami, FL" --cuisine "cuban"
python agents/yelp_agent.py     --location "Portland, OR" --cuisine "vegan"
```

| Argument | Default | Description |
|---|---|---|
| `--location` | `"New York, NY"` | City or address to search in |
| `--cuisine` | `"pizza"` | Type of food to search for |
| `--max-results` | `5` | Number of restaurants to collect |

### Run all five at once

```bash
python agents/run_all_agents.py --location "New York, NY" --cuisine "burgers"
```

Run only specific platforms:

```bash
python agents/run_all_agents.py --platforms doordash yelp --cuisine "sushi"
```

Valid platform names: `doordash`, `grubhub`, `ubereats`, `google`, `yelp`

The orchestrator runs agents **sequentially** and prints aggregated JSON at the end.

---

## What Each Agent Collects

| Field | DoorDash | Grubhub | Uber Eats | Google | Yelp |
|---|:---:|:---:|:---:|:---:|:---:|
| Restaurant name | ✓ | ✓ | ✓ | ✓ | ✓ |
| Star rating | ✓ | ✓ | ✓ | ✓ | ✓ |
| Review count | | ✓ | | ✓ | ✓ |
| Estimated delivery time | ✓ | ✓ | ✓ | | |
| Delivery fee | ✓ | ✓ | ✓ | | |
| Minimum order | | ✓ | | | |
| Price range ($–$$$) | | | | ✓ | ✓ |
| Address / neighborhood | | | | ✓ | ✓ |
| Open/closed status | | | | ✓ | |
| Cuisine category tags | | | | ✓ | ✓ |
| Promotional badges | ✓ | ✓ | ✓ | | |
| Review snippets | | | | | ✓ |
| Delivery/takeout labels | | | | ✓ | ✓ |

---

## Importing as a Module

Each agent exposes an async function you can call from your own code:

```python
from agents.doordash_agent import run_doordash_agent
from agents.yelp_agent import run_yelp_agent
import asyncio

results = asyncio.run(
    run_doordash_agent(location="Brooklyn, NY", cuisine="ramen", max_results=10)
)
print(results)
```

---

## Headless Mode

By default, agents open a visible browser window so you can watch them work. To run silently, change `headless=False` to `headless=True` in any agent file:

```python
browser = Browser(
    config=BrowserConfig(
        headless=True,  # silent run
    )
)
```

---

## Notes

- **No accounts needed.** Agents browse as guests and are explicitly instructed to dismiss login prompts and never enter personal information.
- **Rate limiting.** Running all five agents back-to-back makes real HTTP requests to live websites. Add delays between runs if needed.
- **Site changes.** If a platform updates its UI, the LLM-driven agent will adapt — but the task prompt may need tweaking if the site structure changes dramatically.
