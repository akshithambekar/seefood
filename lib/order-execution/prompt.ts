import type { OrderPayload } from "./types"

const PLATFORM_URLS: Record<string, string> = {
  doordash: "https://www.doordash.com",
  ubereats: "https://www.ubereats.com",
  grubhub: "https://www.grubhub.com",
}

function formatItems(order: OrderPayload): string {
  return order.items
    .map((item) => {
      const base = `${item.quantity}x ${item.name}`
      return item.customizations ? `${base} (${item.customizations})` : base
    })
    .join(", ")
}

export function buildOrderPrompt(order: OrderPayload, hasCredentials: boolean): string {
  const platform = order.platform.toLowerCase()
  const platformUrl = PLATFORM_URLS[platform] ?? `https://www.${platform}.com`
  const destination = order.restaurant_url ?? `${platformUrl} — search for "${order.restaurant_name}"`
  const itemList = formatItems(order)
  const loginInstruction = hasCredentials
    ? "Log in using the provided credentials (email: {{EMAIL}}, password: {{PASSWORD}})."
    : "Proceed without logging in if credentials are not provided."

  // NOTE: Secret placeholder syntax ({{KEY}}) is resolved by the browser-use
  // backend when secrets are provided via the `secrets` option. If the backend
  // uses a different syntax (e.g. $KEY), update these references accordingly.
  return `Go to ${platformUrl}. ${loginInstruction}

Navigate to the restaurant: ${destination}.

Add the following items to the cart: ${itemList}.

Set the delivery address to: ${order.delivery_address}.${order.payment_method ? `\n\nUse payment method: ${order.payment_method}.` : ""}

Place the order.

Once the order is confirmed, return a JSON object with these fields:
- status: "success" if the order was placed, "failed" if it could not be placed
- order_id: the confirmation or order ID shown on screen (string)
- confirmed_total: the final charge amount in dollars (number)
- estimated_delivery_minutes: estimated delivery time in minutes (number)
- confirmation_message: any confirmation text shown on screen (string)
- error: if status is "failed", describe what went wrong (string)`
}
