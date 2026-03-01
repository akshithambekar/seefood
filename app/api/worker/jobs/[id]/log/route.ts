import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { verifyWorkerToken } from "@/lib/worker-auth"
import { appendOrderLogs } from "@/lib/order-logs"

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const authHeader = request.headers.get("Authorization")

  const workerToken = await verifyWorkerToken(authHeader)
  if (!workerToken) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  const orderClerkId = workerToken.clerkId

  const { id } = await params

  const order = await prisma.order.findUnique({ where: { id } })
  if (!order || order.clerkId !== orderClerkId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }

  const body = (await request.json()) as { lines: unknown }
  if (Array.isArray(body.lines) && body.lines.length > 0) {
    const lines = body.lines
      .slice(0, 50)
      .map((l) => String(l).slice(0, 300))
    appendOrderLogs(id, lines)
  }

  return NextResponse.json({ ok: true })
}
