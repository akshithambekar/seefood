"""
Order Execution BrowserUse Agent
Places an order on a delivery platform and returns a structured confirmation result.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
from typing import Literal

from browser_use import Agent, Browser
from auth.browser_factory import make_browser, make_llm
from dotenv import load_dotenv
from pydantic import BaseModel, Field, ValidationError

load_dotenv()

PLATFORM_URLS: dict[str, str] = {
    "doordash": "https://www.doordash.com",
    "ubereats": "https://www.ubereats.com",
    "grubhub": "https://www.grubhub.com",
}

PLATFORM_DOMAINS: dict[str, str] = {
    "doordash": "doordash.com",
    "ubereats": "ubereats.com",
    "grubhub": "grubhub.com",
}

DEFAULT_TIMEOUT_SECONDS = 300


class OrderItem(BaseModel):
    name: str
    quantity: int = Field(ge=1)
    customizations: str | None = None


class OrderPayload(BaseModel):
    platform: str
    restaurant_name: str
    restaurant_url: str | None = None
    items: list[OrderItem]
    estimated_price: float
    estimated_delivery_time: int
    delivery_address: str
    payment_method: str | None = None


class OrderResult(BaseModel):
    status: Literal["success", "failed", "pending"]
    order_id: str | None = None
    confirmed_total: float | None = None
    estimated_delivery_minutes: int | None = None
    confirmation_message: str | None = None
    error: str | None = None


def _get_platform_domain(platform: str) -> str:
    return PLATFORM_DOMAINS.get(platform, f"{platform}.com")


def _get_platform_url(platform: str) -> str:
    return PLATFORM_URLS.get(platform, f"https://www.{platform}.com")


def _get_platform_credentials(platform: str) -> dict[str, str] | None:
    upper = platform.upper()
    email = os.getenv(f"{upper}_EMAIL") or os.getenv("FOOD_DELIVERY_EMAIL")
    password = os.getenv(f"{upper}_PASSWORD") or os.getenv("FOOD_DELIVERY_PASSWORD")
    return {"email": email, "password": password} if email and password else None


def _format_items(order: OrderPayload) -> str:
    formatted_items = []
    for item in order.items:
        base = f"{item.quantity}x {item.name}"
        formatted_items.append(f"{base} ({item.customizations})" if item.customizations else base)
    return ", ".join(formatted_items)


def _build_order_prompt(order: OrderPayload, credentials: dict[str, str] | None) -> str:
    platform = order.platform.lower()
    platform_url = _get_platform_url(platform)
    platform_domain = _get_platform_domain(platform)
    destination = (
        order.restaurant_url
        if order.restaurant_url
        else f'{platform_url} — search for "{order.restaurant_name}"'
    )
    item_list = _format_items(order)

    if credentials:
        login_instruction = (
            "Log in with these credentials if prompted:\n"
            f"- email: {credentials['email']}\n"
            f"- password: {credentials['password']}"
        )
    else:
        login_instruction = "Proceed as guest if credentials are not available."

    payment_instruction = (
        f"\nUse payment method: {order.payment_method}."
        if order.payment_method
        else ""
    )

    return f"""
Go to {platform_url}.

Important constraints:
- Only interact with pages on {platform_domain}.
- Do not create a new account.
- Do not place duplicate orders.
- If login is required, follow this: {login_instruction}

Navigate to the restaurant: {destination}.

Add the following items to the cart exactly as listed: {item_list}.

Set the delivery address to: {order.delivery_address}.{payment_instruction}

Place the order if all required details are available.
If you cannot place the order, stop and return a failed result.

Return ONLY a JSON object with this exact schema:
{{
  "status": "success" | "failed" | "pending",
  "order_id": "string | null",
  "confirmed_total": "number | null",
  "estimated_delivery_minutes": "number | null",
  "confirmation_message": "string | null",
  "error": "string | null"
}}
""".strip()


async def run_order_execution_agent(
    order: OrderPayload,
    timeout_seconds: int = DEFAULT_TIMEOUT_SECONDS,
) -> OrderResult:
    platform = order.platform.lower()
    normalized_order = order.model_copy(update={"platform": platform})
    credentials = _get_platform_credentials(platform)

    browser: Browser | None = None

    try:
        browser = Browser(headless=False)
        llm = make_llm()
        agent = Agent(
            task=_build_order_prompt(normalized_order, credentials),
            llm=llm,
            browser=browser,
            output_model_schema=OrderResult,
        )
        history = await asyncio.wait_for(agent.run(), timeout=timeout_seconds)
        raw = history.final_result()
        if not raw:
            return OrderResult(status="failed", error="Agent returned no result")
        try:
            return OrderResult.model_validate_json(raw)
        except ValidationError:
            return OrderResult(
                status="failed",
                error="Agent returned malformed output for OrderResult schema",
            )
    except asyncio.TimeoutError:
        return OrderResult(
            status="failed",
            error=f"Order execution timed out after {timeout_seconds} seconds",
        )
    except Exception as exc:  # pragma: no cover - runtime/browser errors
        return OrderResult(status="failed", error=str(exc))
    finally:
        if browser is not None:
            await browser.stop()


def _parse_payload_from_args(args: argparse.Namespace) -> OrderPayload:
    if args.payload_json:
        payload_data = json.loads(args.payload_json)
        return OrderPayload.model_validate(payload_data)

    if args.payload_file:
        with open(args.payload_file, "r", encoding="utf-8") as file:
            payload_data = json.load(file)
        return OrderPayload.model_validate(payload_data)

    items = json.loads(args.items_json)
    payload_data = {
        "platform": args.platform,
        "restaurant_name": args.restaurant_name,
        "restaurant_url": args.restaurant_url,
        "items": items,
        "estimated_price": args.estimated_price,
        "estimated_delivery_time": args.estimated_delivery_time,
        "delivery_address": args.delivery_address,
        "payment_method": args.payment_method,
    }
    return OrderPayload.model_validate(payload_data)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Order Execution BrowserUse Agent")
    parser.add_argument(
        "--payload-json",
        default=None,
        help="Full order payload as JSON string",
    )
    parser.add_argument(
        "--payload-file",
        default=None,
        help="Path to a JSON file containing an OrderPayload",
    )
    parser.add_argument("--platform", default="doordash", help="Delivery platform name")
    parser.add_argument("--restaurant-name", default="Test Restaurant (fake)")
    parser.add_argument("--restaurant-url", default=None)
    parser.add_argument(
        "--items-json",
        default='[{"name":"Margherita Pizza","quantity":1},{"name":"Caesar Salad","quantity":2,"customizations":"no croutons"}]',
        help="JSON list for items, e.g. '[{\"name\":\"Burger\",\"quantity\":1}]'",
    )
    parser.add_argument("--estimated-price", type=float, default=35)
    parser.add_argument("--estimated-delivery-time", type=int, default=30)
    parser.add_argument(
        "--delivery-address",
        default="123 Test Street, San Francisco, CA 94105",
    )
    parser.add_argument("--payment-method", default="saved_card")
    parser.add_argument(
        "--timeout-seconds",
        type=int,
        default=DEFAULT_TIMEOUT_SECONDS,
        help="Timeout for agent run",
    )
    cli_args = parser.parse_args()

    try:
        payload = _parse_payload_from_args(cli_args)
        result = asyncio.run(
            run_order_execution_agent(
                order=payload,
                timeout_seconds=cli_args.timeout_seconds,
            )
        )
        print(json.dumps(result.model_dump(), indent=2))
    except (json.JSONDecodeError, ValidationError, OSError) as exc:
        print(
            json.dumps(
                OrderResult(status="failed", error=f"Invalid input payload: {exc}").model_dump(),
                indent=2,
            )
        )
