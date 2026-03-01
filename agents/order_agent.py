"""
Food Order Agent

Receives a restaurant + item selection and a topped-up AgentCard ID, then
launches a BrowserUse agent to place the order on the delivery platform
using the AgentCard's virtual Visa at checkout.

The AgentCard is assumed to already be funded by the time this agent runs.
Funding (user card → AgentCard top-up) is handled upstream by the UI/backend.

USAGE (CLI)
-----------
    python agents/order_agent.py \
        --platform doordash \
        --restaurant "Sushi-San" \
        --address "123 Main St, Chicago, IL" \
        --card-id agc_abc123 \
        --items "Dragon Roll:2" "Miso Soup:1:extra hot"

USAGE (programmatic)
--------------------
    from order_agent import run_order_agent, OrderRequest, OrderItem

    result = await run_order_agent(OrderRequest(
        platform="doordash",
        restaurant_name="Sushi-San",
        delivery_address="123 Main St, Chicago, IL",
        agent_card_id="agc_abc123",
        items=[
            OrderItem(name="Dragon Roll", quantity=2),
            OrderItem(name="Miso Soup", quantity=1, special_instructions="extra hot"),
        ],
    ))
    print(result.model_dump_json(indent=2))
"""

import asyncio
import json
import re
import subprocess
from typing import Optional
from dotenv import load_dotenv
from pydantic import BaseModel
from browser_use import Agent, ChatBrowserUse
from auth.browser_factory import make_browser

load_dotenv()


# ---------------------------------------------------------------------------
# Schemas
# ---------------------------------------------------------------------------

class OrderItem(BaseModel):
    name: str
    quantity: int = 1
    special_instructions: Optional[str] = None


class OrderRequest(BaseModel):
    platform: str           # "doordash" | "ubereats" | "grubhub"
    restaurant_name: str
    delivery_address: str
    agent_card_id: str      # AgentCard ID — card must already be topped up
    items: list[OrderItem]
    tip_percentage: int = 15


class AgentCardDetails(BaseModel):
    card_number: str
    cvv: str
    exp_month: int
    exp_year: int
    last4: str


class OrderResult(BaseModel):
    success: bool
    order_id: Optional[str] = None
    estimated_delivery_minutes: Optional[int] = None
    total_charged: Optional[str] = None
    error: Optional[str] = None


# ---------------------------------------------------------------------------
# AgentCard CLI helper
# ---------------------------------------------------------------------------

def fetch_agent_card(card_id: str) -> AgentCardDetails:
    """
    Retrieve full card details from the AgentCard CLI.
    Runs: agent-cards cards details <card-id>
    """
    try:
        result = subprocess.run(
            ["agent-cards", "cards", "details", card_id, "--json"],
            capture_output=True,
            text=True,
            timeout=15,
        )
        if result.returncode == 0 and result.stdout.strip():
            return _parse_json_output(result.stdout)
    except (subprocess.TimeoutExpired, FileNotFoundError):
        pass

    # fallback: plain-text output (no --json flag)
    result = subprocess.run(
        ["agent-cards", "cards", "details", card_id],
        capture_output=True,
        text=True,
        timeout=15,
    )

    if result.returncode != 0:
        raise RuntimeError(
            f"agent-cards CLI error for card {card_id}:\n{result.stderr.strip()}\n"
            "Make sure agent-cards is installed (`npm install -g agent-cards`) "
            "and you are logged in (`agent-cards login`)."
        )

    return _parse_text_output(result.stdout)


def _parse_json_output(raw: str) -> AgentCardDetails:
    data = json.loads(raw)
    number = str(data.get("number") or data.get("card_number") or data.get("pan", ""))
    cvv    = str(data.get("cvv") or data.get("cvc") or data.get("security_code", ""))
    expiry = str(data.get("expiry") or data.get("exp") or data.get("expiration", ""))

    exp_month, exp_year = _parse_expiry(expiry, data)

    return AgentCardDetails(
        card_number=number.replace(" ", ""),
        cvv=cvv,
        exp_month=exp_month,
        exp_year=exp_year,
        last4=number.replace(" ", "")[-4:],
    )


def _parse_text_output(raw: str) -> AgentCardDetails:
    """
    Parse plain-text CLI output by looking for labelled fields.
    Handles common formats like:
        Number : 4111 1111 1111 1234
        CVV    : 123
        Expiry : 08/2027
    """
    number = _extract(raw, r"(?:number|pan|card)[^\d]*(\d[\d\s]{14,18})", group=1)
    cvv    = _extract(raw, r"(?:cvv|cvc|security)[^\d]*(\d{3,4})",         group=1)
    expiry = _extract(raw, r"(?:expir\w*)[^\d]*(\d{1,2}[/\-]\d{2,4})",    group=1)

    if not number or not cvv or not expiry:
        raise RuntimeError(
            f"Could not parse AgentCard details from CLI output.\n"
            f"Raw output:\n{raw}\n"
            "Check that `agent-cards cards details <id>` returns card number, CVV, and expiry."
        )

    exp_month, exp_year = _parse_expiry(expiry, {})
    clean_number = number.replace(" ", "")

    return AgentCardDetails(
        card_number=clean_number,
        cvv=cvv,
        exp_month=exp_month,
        exp_year=exp_year,
        last4=clean_number[-4:],
    )


def _extract(text: str, pattern: str, group: int = 0) -> Optional[str]:
    match = re.search(pattern, text, re.IGNORECASE)
    return match.group(group).strip() if match else None


def _parse_expiry(expiry_str: str, data: dict) -> tuple[int, int]:
    """Parse MM/YY or MM/YYYY from string, or fall back to separate dict keys."""
    if expiry_str:
        parts = re.split(r"[/\-]", expiry_str.strip())
        if len(parts) == 2:
            month = int(parts[0])
            year  = int(parts[1]) if len(parts[1]) == 4 else 2000 + int(parts[1])
            return month, year

    month = int(data.get("exp_month") or data.get("expiry_month") or 0)
    year  = int(data.get("exp_year")  or data.get("expiry_year")  or 0)
    if month and year:
        return month, year

    raise RuntimeError("Could not parse card expiry date from AgentCard response.")


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

PLATFORM_URLS = {
    "doordash": "https://www.doordash.com",
    "ubereats":  "https://www.ubereats.com",
    "grubhub":   "https://www.grubhub.com",
}


def _format_items(items: list[OrderItem]) -> str:
    lines = []
    for item in items:
        line = f'  - "{item.name}" x{item.quantity}'
        if item.special_instructions:
            line += f'  [instructions: {item.special_instructions}]'
        lines.append(line)
    return "\n".join(lines)


def _build_task(request: OrderRequest, card: AgentCardDetails) -> str:
    platform_url = PLATFORM_URLS[request.platform]
    items_text   = _format_items(request.items)

    return f"""
    You are placing a food delivery order on {request.platform.title()} on behalf of a user.
    The user is already logged in — do NOT sign out.

    === ORDER DETAILS ===
    Platform     : {platform_url}
    Restaurant   : {request.restaurant_name}
    Deliver to   : {request.delivery_address}
    Items:
{items_text}
    Tip          : {request.tip_percentage}%

    === PAYMENT ===
    Use the following virtual Visa card at checkout.
    Enter these details exactly into the card payment form:
      Card number  : {card.card_number}
      Expiry       : {card.exp_month:02d}/{card.exp_year}
      CVV          : {card.cvv}

    If the platform offers saved cards, ignore them — always use this card.
    Do NOT save this card to the account.

    === STEPS ===
    1. Go to {platform_url} and search for "{request.restaurant_name}".
    2. Open the correct restaurant (exact name match).
    3. For each item:
       a. Find it on the menu.
       b. Set the correct quantity.
       c. Apply any special instructions.
       d. Add to cart.
    4. Proceed to checkout.
    5. Confirm delivery address is "{request.delivery_address}". Set it if missing.
    6. Set tip to {request.tip_percentage}%.
    7. At the payment step, choose "Add new card" or "Pay with card" and enter
       the card details from the PAYMENT section above.
    8. Review the order summary (items, quantities, total).
    9. Click the final confirm / place order button.
    10. On the confirmation screen collect:
        - Order ID or confirmation number
        - Estimated delivery time in minutes
        - Total amount charged (including fees and tip)

    === RULES ===
    - Do NOT change the delivery address.
    - Do NOT add unlisted items.
    - Do NOT apply promo codes.
    - If the restaurant is not found: STOP and report error.
    - If any item is unavailable: STOP and report which item.
    - If the card is declined: STOP and report the exact error shown.

    Return JSON:
    {{
      "success": true,
      "order_id": "...",
      "estimated_delivery_minutes": 30,
      "total_charged": "$42.50",
      "error": null
    }}

    On failure:
    {{
      "success": false,
      "order_id": null,
      "estimated_delivery_minutes": null,
      "total_charged": null,
      "error": "exact description of what went wrong"
    }}
    """


# ---------------------------------------------------------------------------
# Main agent
# ---------------------------------------------------------------------------

async def run_order_agent(request: OrderRequest) -> OrderResult:
    """
    Place a food delivery order using a topped-up AgentCard virtual Visa.
    """
    if request.platform not in PLATFORM_URLS:
        return OrderResult(
            success=False,
            error=f"Unsupported platform '{request.platform}'. "
                  f"Choose from: {list(PLATFORM_URLS.keys())}",
        )

    try:
        card = fetch_agent_card(request.agent_card_id)
    except Exception as exc:
        return OrderResult(success=False, error=f"AgentCard error: {exc}")

    print(f"[agentcard] Using virtual Visa ...{card.last4} "
          f"(exp {card.exp_month:02d}/{card.exp_year})")

    browser = make_browser()
    llm     = ChatBrowserUse()

    agent = Agent(
        task=_build_task(request, card),
        llm=llm,
        browser=browser,
        output_model_schema=OrderResult,
    )

    history = await agent.run()
    await browser.stop()

    raw = history.final_result()
    if raw:
        return OrderResult.model_validate_json(raw)

    return OrderResult(
        success=False,
        error="Agent completed but returned no structured result.",
    )


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Place a food order using an AgentCard")
    parser.add_argument("--platform",    required=True, choices=list(PLATFORM_URLS.keys()))
    parser.add_argument("--restaurant",  required=True, dest="restaurant_name")
    parser.add_argument("--address",     required=True, dest="delivery_address")
    parser.add_argument("--card-id",     required=True, dest="agent_card_id",
                        help="Topped-up AgentCard ID, e.g. agc_abc123")
    parser.add_argument("--items",       required=True, nargs="+",
                        help='"Name:Qty" or "Name:Qty:Instructions"')
    parser.add_argument("--tip",         type=int, default=15, dest="tip_percentage")
    args = parser.parse_args()

    items = []
    for raw in args.items:
        parts = raw.split(":", 2)
        items.append(OrderItem(
            name=parts[0],
            quantity=int(parts[1]) if len(parts) > 1 else 1,
            special_instructions=parts[2] if len(parts) > 2 else None,
        ))

    result = asyncio.run(run_order_agent(OrderRequest(
        platform=args.platform,
        restaurant_name=args.restaurant_name,
        delivery_address=args.delivery_address,
        agent_card_id=args.agent_card_id,
        items=items,
        tip_percentage=args.tip_percentage,
    )))

    print(json.dumps(result.model_dump(), indent=2))
