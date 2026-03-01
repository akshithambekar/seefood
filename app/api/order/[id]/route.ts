import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireUserId } from "@/lib/clerk-server"
import { getOrderLogs } from "@/lib/order-logs"

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const userId = await requireUserId()
    const { id } = await params
    const order = await prisma.order.findUnique({ where: { id } })

    if (!order || order.clerkId !== userId) {
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    }

    return NextResponse.json({
      id: order.id,
      status: order.status,
      result: order.result ?? undefined,
      logs: getOrderLogs(order.id),
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error"
    if (msg === "Unauthorized") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
