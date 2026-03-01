import { NextResponse } from "next/server"
import { executeOrder, type OrderPayload } from "@/lib/order-execution"

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as OrderPayload

    if (!body.platform || !body.restaurant_name || !body.items?.length || !body.delivery_address) {
      return NextResponse.json(
        { status: "failed", error: "Missing required fields: platform, restaurant_name, items, delivery_address" },
        { status: 400 }
      )
    }

    const result = await executeOrder(body)
    return NextResponse.json(result)
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error"
    return NextResponse.json({ status: "failed", error: message }, { status: 500 })
  }
}
