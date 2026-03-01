import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireUserId } from "@/lib/clerk-server"
import { generateToken, hashToken } from "@/lib/worker-auth"

export async function GET() {
  try {
    const userId = await requireUserId()
    const record = await prisma.workerToken.findUnique({ where: { clerkId: userId } })

    if (!record) {
      return NextResponse.json({ hasToken: false })
    }

    return NextResponse.json({
      hasToken: true,
      lastSeenAt: record.lastSeenAt?.toISOString() ?? null,
      platformsAuth: record.platformsAuth,
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error"
    if (msg === "Unauthorized") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function POST() {
  try {
    const userId = await requireUserId()
    const token = generateToken()
    const hash = hashToken(token)

    await prisma.workerToken.upsert({
      where: { clerkId: userId },
      create: { clerkId: userId, tokenHash: hash },
      update: { tokenHash: hash, lastSeenAt: null },
    })

    return NextResponse.json({ token })
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error"
    if (msg === "Unauthorized") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function DELETE() {
  try {
    const userId = await requireUserId()
    await prisma.workerToken.deleteMany({ where: { clerkId: userId } })
    return NextResponse.json({ ok: true })
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error"
    if (msg === "Unauthorized") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
