# Restaurant Platform BrowserUse Agents

These agents use [BrowserUse](https://github.com/browser-use/browser-use) to autonomously browse restaurant platforms, collect publicly available data, and place food orders — all driven by a natural language task prompt and a cloud LLM.

---

## How It Works

```
.env
 ├── BROWSER_USE_API_KEY  →  make_llm()   →  LLM (model set by BROWSER_USE_MODEL)
 ├── BROWSER_USE_MODEL                            ↓
 └── BROWSER_USE_PROFILE_ID  →  make_browser()  →  Browser (authenticated if auth_state.json present)
                                                      ↓
                                          BrowserUse Agent + task prompt
                                                      ↓
                                       Navigates, reads, returns structured JSON
```

1. **`load_dotenv()`** loads all keys from `agents/.env`.
2. **`make_llm()`** in `auth/browser_factory.py` selects the model from `BROWSER_USE_MODEL` and returns the right LLM instance — swap models with one env var change.
3. **`make_browser()`** returns a `Browser` loaded with `auth/auth_state.json` cookies if present (authenticated session), otherwise a clean guest session.
4. The **`Agent`** receives a natural language task, navigates the site autonomously, and returns a **typed Pydantic object** validated against `output_model_schema`.

---

## File Structure

```
agents/
├── doordash_agent.py            # Scrape DoorDash
├── grubhub_agent.py             # Scrape Grubhub
├── ubereats_agent.py            # Scrape Uber Eats
├── google_restaurants_agent.py  # Scrape Google Search / Maps
├── yelp_agent.py                # Scrape Yelp
├── general_agent.py             # Multi-source research (TripAdvisor, Eater, Reddit, etc.)
├── order_agent.py               # Place a food order using an AgentCard virtual Visa
├── run_all_agents.py            # Orchestrator — runs scraper agents in parallel
├── schema.py                    # Shared Pydantic output models
├── requirements.txt
├── .env.example
└── auth/
    ├── browser_factory.py       # make_browser() + make_llm() used by all agents
    ├── setup_auth.py            # One-time cloud auth setup (saves login state)
    ├── card_vault.py            # Encrypted local card storage (Fernet/PBKDF2)
    ├── save_card.py             # CLI to manage the card vault
    ├── auth_state.json          # Generated — gitignored
    └── card_vault.json          # Generated — gitignored
```

---

## Setup

### 1. Install Python dependencies

```bash
pip install -r agents/requirements.txt
```

Installs:
- `browser-use` — browser automation framework + `ChatBrowserUse`
- `browser-use-sdk` — BrowserUse cloud SDK (used by auth setup)
- `python-dotenv` — reads `.env`
- `cryptography` — encrypts the local card vault

### 2. Install the AgentCard CLI (for order agent)

```bash
npm install -g agent-cards
agent-cards login
```

### 3. Create your `.env` file

```bash
cp agents/.env.example agents/.env
```

Fill in:

```env
# Required — get a key at cloud.browser-use.com
BROWSER_USE_API_KEY=bu-...

# Optional — set after running setup_auth.py
BROWSER_USE_PROFILE_ID=

# Model selection (see "Changing the Model" below)
BROWSER_USE_MODEL=bu-1-0

# Required for the card vault (choose any strong passphrase)
VAULT_PASSPHRASE=choose_a_strong_passphrase_here
```

`.env*` is covered by the root `.gitignore` — it will never be committed.

---

## Authentication (Optional but Recommended)

Running agents logged in gives better results — personalised addresses, saved preferences, and access to account-level data.

### Set up a cloud auth profile (one time)

```bash
python agents/auth/setup_auth.py
```

This uses the BrowserUse cloud SDK to:
1. Create a persistent cloud browser profile.
2. Open a live browser URL for each platform so you can log in.
3. Save the login state to the cloud profile.
4. Write `BROWSER_USE_PROFILE_ID` to your `.env`.

Target specific platforms only:

```bash
python agents/auth/setup_auth.py --platforms doordash ubereats
```

Force a fresh profile:

```bash
python agents/auth/setup_auth.py --new-profile
```

Once set up, all agents automatically use the authenticated session. Re-run whenever sessions expire.

---

## Changing the Model

All agents read `BROWSER_USE_MODEL` from `.env` via `make_llm()`. Change it once to affect every agent:

```env
# BrowserUse credits (default — no extra API key needed)
BROWSER_USE_MODEL=bu-1-0       # fast, cost-effective
BROWSER_USE_MODEL=bu-2-0       # premium

# Anthropic — also set ANTHROPIC_API_KEY, pip install langchain-anthropic
BROWSER_USE_MODEL=claude-sonnet-4-6

# OpenAI — also set OPENAI_API_KEY, pip install langchain-openai
BROWSER_USE_MODEL=gpt-4o

# Google — also set GOOGLE_API_KEY, pip install langchain-google-genai
BROWSER_USE_MODEL=gemini-flash-latest
```

---

## Running the Scraper Agents

### Single platform

```bash
python agents/doordash_agent.py              --location "Chicago, IL" --cuisine "sushi"
python agents/grubhub_agent.py               --location "Austin, TX"  --cuisine "tacos"
python agents/ubereats_agent.py              --location "Seattle, WA" --cuisine "ramen"
python agents/google_restaurants_agent.py    --location "Miami, FL"   --cuisine "cuban"
python agents/yelp_agent.py                  --location "Portland, OR" --cuisine "vegan"
```

| Argument | Default | Description |
|---|---|---|
| `--location` | `"New York, NY"` | City or address to search in |
| `--cuisine` | `"pizza"` | Cuisine type to search for |
| `--max-results` | `5` | Number of restaurants to collect |

### General multi-source agent

Searches TripAdvisor, OpenTable, Eater, Reddit, and food blogs in one run, then cross-references and deduplicates results:

```bash
python agents/general_agent.py --location "Chicago, IL" --cuisine "ramen"

# Specific sources only
python agents/general_agent.py --location "Austin, TX" --cuisine "bbq" \
  --sources reddit eater
```

Valid `--sources` values: `tripadvisor`, `opentable`, `eater`, `reddit`, `google_blogs`

### Run all platforms in parallel

```bash
python agents/run_all_agents.py --location "New York, NY" --cuisine "burgers"

# Specific platforms only
python agents/run_all_agents.py --platforms doordash yelp --cuisine "sushi"

# Include the general multi-source agent
python agents/run_all_agents.py --platforms doordash yelp general --cuisine "pizza"
```

Valid `--platforms` values: `doordash`, `grubhub`, `ubereats`, `google`, `yelp`, `general`

The orchestrator runs agents **in parallel** and prints aggregated JSON when all complete.

---

## Output Schema

Every scraper agent returns a `PlatformResults` object (defined in `schema.py`):

```json
{
  "platform": "doordash",
  "location": "Chicago, IL",
  "cuisine_searched": "sushi",
  "restaurants": [
    {
      "name": "Sushi-San",
      "rating": 4.7,
      "review_count": 320,
      "price_range": "$$",
      "cuisine": "Japanese",
      "delivery_time_minutes": 25,
      "delivery_fee": "$1.99",
      "address": "River North, Chicago",
      "badges": ["Top Rated"],
      "top_items": [
        { "name": "Dragon Roll", "price": "$16.99", "description": "Shrimp tempura, avocado" }
      ]
    }
  ]
}
```

Fields not available on a given platform are `null` — keys are always present.

### What each platform provides

| Field | DoorDash | Grubhub | Uber Eats | Google | Yelp | General |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| Restaurant name | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Star rating | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Review count | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Delivery time | ✓ | ✓ | ✓ | | | |
| Delivery fee | ✓ | ✓ | ✓ | | | |
| Price range | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Address | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Cuisine tags | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Badges / accolades | ✓ | ✓ | ✓ | | | ✓ |
| Top menu items + prices | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Cross-source deduplication | | | | | | ✓ |

---

## Order Agent

Places a real food order on a delivery platform using a topped-up [AgentCard](https://agentcard.sh) virtual Visa.

### Payment flow

```
User enters card on UI
    → UI backend tops up an AgentCard  (agent-cards cards create --amount 50)
    → UI backend gets back an AgentCard ID (agc_xxxx)
    → UI calls order_agent with that ID

order_agent.py
    → agent-cards cards details agc_xxxx   (subprocess call to CLI)
    → gets virtual Visa number, CVV, expiry
    → BrowserUse agent navigates to platform, builds cart, enters card at checkout
    → returns OrderResult JSON
```

### Run the order agent

```bash
python agents/order_agent.py \
  --platform doordash \
  --restaurant "Sushi-San" \
  --address "123 Main St, Chicago, IL" \
  --card-id agc_abc123 \
  --items "Dragon Roll:2" "Miso Soup:1:extra hot" \
  --tip 18
```

Item format: `"Name:Quantity"` or `"Name:Quantity:Special instructions"`

| Argument | Required | Description |
|---|---|---|
| `--platform` | yes | `doordash`, `ubereats`, or `grubhub` |
| `--restaurant` | yes | Exact restaurant name to find |
| `--address` | yes | Delivery address |
| `--card-id` | yes | Topped-up AgentCard ID |
| `--items` | yes | One or more items |
| `--tip` | no (default 15) | Tip percentage |

### Order result schema

```json
{
  "success": true,
  "order_id": "DD-123456",
  "estimated_delivery_minutes": 30,
  "total_charged": "$42.50",
  "error": null
}
```

### Programmatic usage

```python
from order_agent import run_order_agent, OrderRequest, OrderItem
import asyncio

result = asyncio.run(run_order_agent(OrderRequest(
    platform="doordash",
    restaurant_name="Sushi-San",
    delivery_address="123 Main St, Chicago, IL",
    agent_card_id="agc_abc123",
    items=[
        OrderItem(name="Dragon Roll", quantity=2),
        OrderItem(name="Miso Soup", quantity=1, special_instructions="extra hot"),
    ],
    tip_percentage=18,
)))
print(result.model_dump_json(indent=2))
```

---

## Local Card Vault (Fallback)

A Fernet-encrypted local vault (`auth/card_vault.json`) stores card details for use cases where AgentCard isn't available. Card numbers and CVVs are encrypted using a key derived from `VAULT_PASSPHRASE` via PBKDF2-SHA256 (480k iterations).

```bash
# Add a card (card number and CVV entered via hidden prompt)
python agents/auth/save_card.py add

# List stored cards (label + last4 only — no sensitive data shown)
python agents/auth/save_card.py list

# Delete a card
python agents/auth/save_card.py delete --last4 4242
```

`card_vault.json` is gitignored and never committed.

---

## Importing Agents as Modules

```python
from agents.doordash_agent import run_doordash_agent
from agents.order_agent import run_order_agent, OrderRequest, OrderItem
import asyncio

# Scrape
restaurants = asyncio.run(
    run_doordash_agent(location="Brooklyn, NY", cuisine="ramen", max_results=10)
)

# Order
result = asyncio.run(run_order_agent(OrderRequest(
    platform="doordash",
    restaurant_name="Sushi-San",
    delivery_address="123 Main St, Brooklyn, NY",
    agent_card_id="agc_abc123",
    items=[OrderItem(name="Dragon Roll", quantity=2)],
)))
```

---

## Headless Mode

Agents run with a visible browser by default. To run silently, pass `headless=True` to `make_browser()` in any agent, or update `browser_factory.py` to default to `True`:

```python
browser = make_browser(headless=True)
```

---

## Notes

- **Auth sessions** are stored in `auth/auth_state.json` (gitignored). Re-run `setup_auth.py` when sessions expire.
- **Parallel scraping** — `run_all_agents.py` runs platforms concurrently via `asyncio.gather`. Each opens its own browser instance.
- **Model swaps** — all agents share `make_llm()` from `browser_factory.py`. One env var change affects everything.
- **AgentCard** — the virtual Visa is single-use by default and capped to the amount loaded, so the agent cannot overspend.
- **Site changes** — BrowserUse agents are resilient to minor UI changes since the LLM reads the page visually. Major redesigns may require task prompt updates.
