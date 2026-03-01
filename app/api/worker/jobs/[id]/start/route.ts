import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { verifyWorkerToken } from "@/lib/worker-auth"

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

  await prisma.order.update({
    where: { id },
    data: { status: "processing", startedAt: new Date() },
  })

  return NextResponse.json({ ok: true })
}
