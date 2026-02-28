"""
Food Order Agent

Receives a restaurant + item selection, fetches the user's saved payment method
from Stripe, then launches a BrowserUse agent to place the order on the correct
delivery platform using the authenticated session.

USAGE (CLI)
-----------
    python agents/order_agent.py \
        --platform doordash \
        --restaurant "Sushi-San" \
        --address "123 Main St, Chicago, IL" \
        --stripe-customer cus_abc123 \
        --items "Dragon Roll:2" "Miso Soup:1:extra hot"

USAGE (programmatic)
--------------------
    from order_agent import run_order_agent, OrderRequest, OrderItem

    result = await run_order_agent(OrderRequest(
        platform="doordash",
        restaurant_name="Sushi-San",
        delivery_address="123 Main St, Chicago, IL",
        stripe_customer_id="cus_abc123",
        items=[
            OrderItem(name="Dragon Roll", quantity=2),
            OrderItem(name="Miso Soup", quantity=1, special_instructions="extra hot"),
        ],
    ))
    print(result.model_dump_json(indent=2))
"""

import asyncio
import json
import os
from typing import Optional
from dotenv import load_dotenv
from pydantic import BaseModel
import stripe
from browser_use import Agent, ChatBrowserUse
from auth.browser_factory import make_browser

load_dotenv()

stripe.api_key = os.environ.get("STRIPE_SECRET_KEY")

# ---------------------------------------------------------------------------
# Input / output schemas
# ---------------------------------------------------------------------------

class OrderItem(BaseModel):
    name: str
    quantity: int = 1
    special_instructions: Optional[str] = None


class OrderRequest(BaseModel):
    platform: str                   # "doordash" | "ubereats" | "grubhub"
    restaurant_name: str
    delivery_address: str
    stripe_customer_id: str         # e.g. "cus_abc123"
    items: list[OrderItem]
    tip_percentage: int = 15        # default tip %


class PaymentInfo(BaseModel):
    card_brand: str                 # e.g. "visa", "mastercard"
    last4: str                      # last 4 digits shown on platform to identify card
    exp_month: int
    exp_year: int
    cardholder_name: Optional[str]


class OrderResult(BaseModel):
    success: bool
    order_id: Optional[str] = None
    estimated_delivery_minutes: Optional[int] = None
    total_charged: Optional[str] = None
    error: Optional[str] = None


# ---------------------------------------------------------------------------
# Stripe helper
# ---------------------------------------------------------------------------

def fetch_payment_info(stripe_customer_id: str) -> PaymentInfo:
    """
    Retrieve the customer's default (or first) saved card from Stripe.
    Only non-sensitive metadata is returned — no full card numbers.
    """
    payment_methods = stripe.PaymentMethod.list(
        customer=stripe_customer_id,
        type="card",
        limit=1,
    )

    if not payment_methods.data:
        raise ValueError(
            f"No saved card found for Stripe customer {stripe_customer_id}. "
            "Ask the user to add a payment method first."
        )

    pm = payment_methods.data[0]
    card = pm.card
    billing = pm.billing_details

    return PaymentInfo(
        card_brand=card.brand,
        last4=card.last4,
        exp_month=card.exp_month,
        exp_year=card.exp_year,
        cardholder_name=billing.name if billing else None,
    )


# ---------------------------------------------------------------------------
# Platform URL helpers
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
            line += f' (instructions: {item.special_instructions})'
        lines.append(line)
    return "\n".join(lines)


# ---------------------------------------------------------------------------
# Main agent
# ---------------------------------------------------------------------------

async def run_order_agent(request: OrderRequest) -> OrderResult:
    """
    Place a food order on a delivery platform using a BrowserUse agent.

    Steps:
    1. Validate platform.
    2. Fetch Stripe payment info (last4 + brand to identify the saved card).
    3. Launch an authenticated browser agent.
    4. Agent finds the restaurant, builds the cart, selects the correct
       saved card, and confirms the order.
    5. Return structured result.
    """
    if request.platform not in PLATFORM_URLS:
        return OrderResult(
            success=False,
            error=f"Unsupported platform '{request.platform}'. "
                  f"Choose from: {list(PLATFORM_URLS.keys())}",
        )

    # --- fetch payment info from Stripe ---
    try:
        payment = fetch_payment_info(request.stripe_customer_id)
    except Exception as exc:
        return OrderResult(success=False, error=f"Stripe error: {exc}")

    platform_url = PLATFORM_URLS[request.platform]
    items_text = _format_items(request.items)

    task = f"""
    You are placing a food delivery order on {request.platform.title()} on behalf of a user.
    The user is already logged in — do NOT sign out or navigate away from the app.

    === ORDER DETAILS ===
    Platform URL : {platform_url}
    Restaurant   : {request.restaurant_name}
    Deliver to   : {request.delivery_address}
    Items to order:
{items_text}
    Tip          : {request.tip_percentage}%

    === PAYMENT ===
    The user has a saved {payment.card_brand.title()} card ending in {payment.last4}
    (expires {payment.exp_month:02d}/{payment.exp_year}).
    Select THIS card at checkout — do NOT enter new card details.
    If multiple cards are listed, pick the one ending in {payment.last4}.

    === STEPS ===
    1. Go to {platform_url} and search for "{request.restaurant_name}".
    2. Open the correct restaurant (match the name exactly).
    3. For each item in the order list:
       a. Find the item on the menu.
       b. Set the quantity to the number specified.
       c. Add any special instructions if given.
       d. Add to cart.
    4. Go to checkout / cart.
    5. Confirm the delivery address is "{request.delivery_address}".
       If the address is not already set, enter it now.
    6. Set the tip to {request.tip_percentage}%.
    7. At the payment step, select the saved {payment.card_brand.title()} card
       ending in {payment.last4}. Do NOT add a new card.
    8. Review the order summary. Verify item names, quantities, and total.
    9. Place the order by clicking the final confirm / place order button.
    10. Wait for the confirmation screen. Collect:
        - Order ID or confirmation number
        - Estimated delivery time in minutes
        - Total amount charged (including fees and tip)

    === IMPORTANT RULES ===
    - Do NOT change the delivery address to anything other than "{request.delivery_address}".
    - Do NOT add items that were not listed above.
    - Do NOT enter or modify any card details — only SELECT the existing saved card.
    - If the restaurant is not found, STOP and report an error immediately.
    - If any item is unavailable, STOP and report which item is missing.
    - If the saved card ending in {payment.last4} is not available, STOP and report it.

    Return a JSON object with:
    {{
      "success": true,
      "order_id": "...",
      "estimated_delivery_minutes": 30,
      "total_charged": "$42.50",
      "error": null
    }}

    If anything goes wrong, return:
    {{
      "success": false,
      "order_id": null,
      "estimated_delivery_minutes": null,
      "total_charged": null,
      "error": "Describe exactly what went wrong"
    }}
    """

    browser = make_browser()
    llm = ChatBrowserUse()

    agent = Agent(
        task=task,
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
        error="Agent completed but returned no result. Check the browser session logs.",
    )


# ---------------------------------------------------------------------------
# CLI entrypoint
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Place a food delivery order via BrowserUse")
    parser.add_argument("--platform", required=True, choices=list(PLATFORM_URLS.keys()))
    parser.add_argument("--restaurant", required=True, dest="restaurant_name")
    parser.add_argument("--address", required=True, dest="delivery_address")
    parser.add_argument("--stripe-customer", required=True, dest="stripe_customer_id",
                        help="Stripe customer ID, e.g. cus_abc123")
    parser.add_argument(
        "--items", required=True, nargs="+",
        help='Items in format "Name:Qty" or "Name:Qty:Instructions". '
             'Example: "Dragon Roll:2" "Miso Soup:1:extra hot"',
    )
    parser.add_argument("--tip", type=int, default=15, dest="tip_percentage")
    args = parser.parse_args()

    # parse items
    order_items = []
    for raw in args.items:
        parts = raw.split(":", 2)
        order_items.append(OrderItem(
            name=parts[0],
            quantity=int(parts[1]) if len(parts) > 1 else 1,
            special_instructions=parts[2] if len(parts) > 2 else None,
        ))

    request = OrderRequest(
        platform=args.platform,
        restaurant_name=args.restaurant_name,
        delivery_address=args.delivery_address,
        stripe_customer_id=args.stripe_customer_id,
        items=order_items,
        tip_percentage=args.tip_percentage,
    )

    result = asyncio.run(run_order_agent(request))
    print(json.dumps(result.model_dump(), indent=2))
