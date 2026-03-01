import { NextResponse } from "next/server"
import { requireUserId } from "@/lib/clerk-server"
import { prisma } from "@/lib/db"
import { getLiveUrl } from "@/lib/order-live-urls"

export interface ActiveOrder {
  id: string
  platform: string
  restaurantName: string
  status: "pending" | "processing"
  createdAt: string
  startedAt: string | null
  itemCount: number
  liveViewUrl: string | null
}

export async function GET() {
  const userId = await requireUserId()

  const rows = await prisma.order.findMany({
    where: {
      clerkId: userId,
      status: { in: ["pending", "processing"] },
    },
    select: {
      id: true,
      platform: true,
      restaurantName: true,
      status: true,
      createdAt: true,
      startedAt: true,
      items: true,
    },
    orderBy: { createdAt: "desc" },
    take: 20,
  })

  const orders: ActiveOrder[] = rows.map((o) => ({
    id: o.id,
    platform: o.platform,
    restaurantName: o.restaurantName,
    status: o.status as "pending" | "processing",
    createdAt: o.createdAt.toISOString(),
    startedAt: o.startedAt?.toISOString() ?? null,
    itemCount: Array.isArray(o.items) ? (o.items as unknown[]).length : 0,
    liveViewUrl: (() => { try { return getLiveUrl(o.id) } catch { return null } })(),
  }))

  return NextResponse.json({
    orders,
    cloudEnabled: process.env.NEXT_PUBLIC_CLOUD_AGENTS_ENABLED === "true",
  })
}
