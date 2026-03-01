import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { verifyWorkerToken } from "@/lib/worker-auth"
import { clearOrderLogs } from "@/lib/order-logs"
import { clearLiveUrl } from "@/lib/order-live-urls"

interface ResultBody {
  success: boolean
  order_id?: string
  total_charged?: string
  estimated_delivery_minutes?: number
  error?: string
  platforms_auth?: string[]
}

function isSystemWorker(authHeader: string | null): boolean {
  const secret = process.env.WORKER_SECRET
  return !!secret && authHeader === `Bearer ${secret}`
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const authHeader = request.headers.get("Authorization")

  let orderClerkId: string | undefined
  let workerTokenId: number | undefined

  if (!isSystemWorker(authHeader)) {
    const workerToken = await verifyWorkerToken(authHeader)
    if (!workerToken) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    orderClerkId = workerToken.clerkId
    workerTokenId = workerToken.id
  }

  const { id } = await params
  const order = await prisma.order.findUnique({ where: { id } })

  if (!order) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }

  if (orderClerkId && order.clerkId !== orderClerkId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }

  const body = (await request.json()) as ResultBody

  await prisma.order.update({
    where: { id },
    data: {
      status: body.success ? "completed" : "failed",
      result: {
        success: body.success,
        order_id: body.order_id ?? null,
        total_charged: body.total_charged ?? null,
        estimated_delivery_minutes: body.estimated_delivery_minutes ?? null,
        error: body.error ?? null,
      },
      completedAt: new Date(),
    },
  })

  // Update platforms auth list if provided (local worker only)
  if (body.platforms_auth && workerTokenId) {
    await prisma.workerToken.update({
      where: { id: workerTokenId },
      data: { platformsAuth: body.platforms_auth },
    })
  }

  clearOrderLogs(id)
  clearLiveUrl(id)
  return NextResponse.json({ ok: true })
}
