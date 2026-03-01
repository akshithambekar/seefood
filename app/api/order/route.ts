import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireUserId } from "@/lib/clerk-server"

export async function POST(request: Request) {
  try {
    const userId = await requireUserId()
    const body = (await request.json()) as {
      platform: string
      restaurant_name: string
      items: { name: string; quantity: number; customizations?: string }[]
      delivery_address: string
      estimated_price?: number
      estimated_delivery_time?: number
      payment_method?: string
    }

    if (!body.platform || !body.restaurant_name || !body.items?.length || !body.delivery_address) {
      return NextResponse.json(
        { error: "Missing required fields: platform, restaurant_name, items, delivery_address" },
        { status: 400 },
      )
    }

    const order = await prisma.order.create({
      data: {
        clerkId: userId,
        status: "pending",
        platform: body.platform,
        restaurantName: body.restaurant_name,
        items: body.items,
        deliveryAddress: body.delivery_address,
      },
    })

    return NextResponse.json({ orderId: order.id, status: "pending" })
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error"
    if (msg === "Unauthorized") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
