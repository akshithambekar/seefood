import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { verifyWorkerToken } from "@/lib/worker-auth"
import { setLiveUrl } from "@/lib/order-live-urls"

function isSystemWorker(authHeader: string | null): boolean {
  const secret = process.env.WORKER_SECRET
  return !!secret && authHeader === `Bearer ${secret}`
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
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

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
    }

    const url = (body as Record<string, unknown>)?.url
    if (typeof url !== "string" || url.trim() === "") {
      return NextResponse.json({ error: "url must be a non-empty string" }, { status: 400 })
    }

    const order = await prisma.order.findUnique({ where: { id } })

    if (!order) {
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    }

    if (orderClerkId && order.clerkId !== orderClerkId) {
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    }

    setLiveUrl(id, url.trim())
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 })
  }
}
