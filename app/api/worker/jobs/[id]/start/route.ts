import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { verifyWorkerToken } from "@/lib/worker-auth"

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
  const order = await prisma.order.findUnique({ where: { id } })

  if (!order) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }

  if (orderClerkId && order.clerkId !== orderClerkId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }

  await prisma.order.update({
    where: { id },
    data: { status: "processing", startedAt: new Date() },
  })

  return NextResponse.json({ ok: true })
}
