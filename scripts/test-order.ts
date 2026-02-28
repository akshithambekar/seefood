/**
 * Smoke test for executeOrder().
 *
 * Does NOT place a real order — uses a fake restaurant URL so the agent will
 * fail to find the restaurant and return status: "failed". The goal is to
 * verify that:
 *   1. The module imports correctly
 *   2. The SDK accepts the payload and options without throwing
 *   3. result.output is typed as OrderResult
 *
 * Usage:
 *   BROWSER_USE_API_KEY=bu_... DOORDASH_EMAIL=test@example.com DOORDASH_PASSWORD=test \
 *     npx tsx scripts/test-order.ts
 */

import { executeOrder, type OrderPayload } from "../lib/order-execution"

const testPayload: OrderPayload = {
  platform: "doordash",
  restaurant_name: "Test Restaurant (fake — do not place real order)",
  restaurant_url: "https://www.doordash.com/store/nonexistent-test-restaurant-000000/",
  items: [
    { name: "Margherita Pizza", quantity: 1 },
    { name: "Caesar Salad", quantity: 2, customizations: "no croutons" },
  ],
  estimated_price: 35.0,
  estimated_delivery_time: 30,
  delivery_address: "123 Test Street, San Francisco, CA 94105",
  payment_method: "saved_card",
}

async function main() {
  console.log("Starting test order execution...")
  console.log("Payload:", JSON.stringify(testPayload, null, 2))

  const result = await executeOrder(testPayload)

  console.log("\nResult:", JSON.stringify(result, null, 2))
  console.log("\nStatus:", result.status)

  if (result.order_id) console.log("Order ID:", result.order_id)
  if (result.confirmed_total != null) console.log("Total: $" + result.confirmed_total)
  if (result.estimated_delivery_minutes != null)
    console.log("ETA:", result.estimated_delivery_minutes, "min")
  if (result.error) console.log("Error:", result.error)
}

main().catch((err) => {
  console.error("Unexpected error:", err)
  process.exit(1)
})
