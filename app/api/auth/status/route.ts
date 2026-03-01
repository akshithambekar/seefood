import { NextResponse } from "next/server"
import { requireUserId } from "@/lib/clerk-server"
import { hasPlatformCredential } from "@/lib/platform-auth-db"
import { prisma } from "@/lib/db"

const WORKER_HEARTBEAT_MS = 90_000

// GET /api/auth/status?platform=doordash → { platform, loggedIn, workerConnected }
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const platform = searchParams.get("platform") ?? ""

  if (!platform) {
    return NextResponse.json({ error: "Missing platform query param" }, { status: 400 })
  }

  try {
    const userId = await requireUserId()
    const loggedIn = await hasPlatformCredential(userId, platform)
    const workerToken = await prisma.workerToken.findUnique({
      where: { clerkId: userId },
      select: { lastSeenAt: true },
    })
    const workerConnected =
      !!workerToken?.lastSeenAt &&
      Date.now() - workerToken.lastSeenAt.getTime() <= WORKER_HEARTBEAT_MS

    return NextResponse.json({
      platform,
      loggedIn,
      workerConnected,
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error"
    if (msg === "Unauthorized") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    return NextResponse.json({ platform, loggedIn: false, workerConnected: false })
  }
}
