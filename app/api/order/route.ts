import { NextResponse } from "next/server"
import { executeOrder, type OrderPayload } from "@/lib/order-execution"

const testPayload: OrderPayload = {
  platform: "doordash",
  restaurant_name: "Test Restaurant (fake)",
  restaurant_url: "https://www.doordash.com/store/nonexistent-test-restaurant-000000/",
  items: [
    { name: "Margherita Pizza", quantity: 1 },
    { name: "Caesar Salad", quantity: 2, customizations: "no croutons" },
  ],
  estimated_price: 35,
  estimated_delivery_time: 30,
  delivery_address: "123 Test Street, San Francisco, CA 94105",
  payment_method: "saved_card",
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Partial<OrderPayload>
    const payload = { ...testPayload, ...body }
    const result = await executeOrder(payload)
    return NextResponse.json(result)
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error"
    return NextResponse.json({ status: "failed", error: message }, { status: 500 })
  }
}
