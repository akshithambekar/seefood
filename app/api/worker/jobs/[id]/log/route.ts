import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { verifyWorkerToken } from "@/lib/worker-auth"
import { appendOrderLogs } from "@/lib/order-logs"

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

  if (!isSystemWorker(authHeader)) {
    const workerToken = await verifyWorkerToken(authHeader)
    if (!workerToken) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    orderClerkId = workerToken.clerkId
  }

  const { id } = await params

  if (orderClerkId) {
    const order = await prisma.order.findUnique({ where: { id } })
    if (!order || order.clerkId !== orderClerkId) {
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    }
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
