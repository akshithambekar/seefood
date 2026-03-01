import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { verifyWorkerToken } from "@/lib/worker-auth"

interface ResultBody {
  success: boolean
  order_id?: string
  total_charged?: string
  estimated_delivery_minutes?: number
  error?: string
  platforms_auth?: string[]
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const workerToken = await verifyWorkerToken(request.headers.get("Authorization"))
  if (!workerToken) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const { id } = await params
  const order = await prisma.order.findUnique({ where: { id } })

  if (!order || order.clerkId !== workerToken.clerkId) {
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

  // Update platforms auth list if provided
  if (body.platforms_auth) {
    await prisma.workerToken.update({
      where: { id: workerToken.id },
      data: { platformsAuth: body.platforms_auth },
    })
  }

  return NextResponse.json({ ok: true })
}
