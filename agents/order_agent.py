"""
Food Order Agent

Receives a restaurant + item selection, fetches payment details from the
local encrypted vault, then launches a BrowserUse agent to place the order
on the delivery platform.

USAGE (CLI)
-----------
    python agents/order_agent.py \
        --platform doordash \
        --restaurant "Sushi-San" \
        --address "123 Main St, Chicago, IL" \
        --items "Dragon Roll:2" "Miso Soup:1:extra hot"

USAGE (programmatic)
--------------------
    from order_agent import run_order_agent, OrderRequest, OrderItem

    result = await run_order_agent(OrderRequest(
        platform="doordash",
        restaurant_name="Sushi-San",
        delivery_address="123 Main St, Chicago, IL",
        items=[
            OrderItem(name="Dragon Roll", quantity=2),
            OrderItem(name="Miso Soup", quantity=1, special_instructions="extra hot"),
        ],
    ))
    print(result.model_dump_json(indent=2))
"""

import asyncio
import json
from typing import Optional
from dotenv import load_dotenv
from pydantic import BaseModel
from browser_use import Agent
from auth.browser_factory import make_browser, make_llm
from auth.card_vault import get_default_card, PlaintextCard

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
    items: list[OrderItem]
    tip_percentage: int = 15


class OrderResult(BaseModel):
    success: bool
    order_id: Optional[str] = None
    estimated_delivery_minutes: Optional[int] = None
    total_charged: Optional[str] = None
    error: Optional[str] = None


# ---------------------------------------------------------------------------
# Vault card helper
# ---------------------------------------------------------------------------

def _get_vault_card() -> PlaintextCard:
    """Retrieve the default card from the local encrypted vault."""
    card = get_default_card()
    if not card:
        raise RuntimeError(
            "No card found in vault. "
            "Add a card via the SeeFood payment step or run: "
            "python agents/auth/vault_api.py save"
        )
    return card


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


def _build_task(request: OrderRequest, card: PlaintextCard) -> str:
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
    First check if there is already a saved/default payment method on this account.
    If a saved card exists: select it and proceed without entering new card details.
    If no saved card: click "Add new card" or equivalent and enter:
      Card number : {card.card_number}
      Expiry      : {card.exp_month:02d}/{card.exp_year}
      CVV         : {card.cvv}
      Name        : {card.cardholder_name}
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
    7. At the payment step, use a saved card if available, otherwise add the card
       from the PAYMENT section above.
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
    Place a food delivery order using the card stored in the local vault.
    """
    if request.platform not in PLATFORM_URLS:
        return OrderResult(
            success=False,
            error=f"Unsupported platform '{request.platform}'. "
                  f"Choose from: {list(PLATFORM_URLS.keys())}",
        )

    try:
        card = _get_vault_card()
    except Exception as exc:
        return OrderResult(success=False, error=f"Vault error: {exc}")

    print(f"[vault] Using card ...{card.last4} "
          f"(exp {card.exp_month:02d}/{card.exp_year})")

    browser = make_browser()
    llm = make_llm()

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

    parser = argparse.ArgumentParser(description="Place a food order using the encrypted vault card")
    parser.add_argument("--platform",    required=True, choices=list(PLATFORM_URLS.keys()))
    parser.add_argument("--restaurant",  required=True, dest="restaurant_name")
    parser.add_argument("--address",     required=True, dest="delivery_address")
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
        items=items,
        tip_percentage=args.tip_percentage,
    )))

    print(json.dumps(result.model_dump(), indent=2))
