import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { requireUserId } from "@/lib/clerk-server"

// GET /api/auth/status?platform=doordash → { platform, loggedIn, workerConnected }
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const platform = searchParams.get("platform") ?? ""

  if (!platform) {
    return NextResponse.json({ error: "Missing platform query param" }, { status: 400 })
  }

  try {
    const userId = await requireUserId()
    const worker = await prisma.workerToken.findUnique({ where: { clerkId: userId } })

    const recentlySeen =
      worker?.lastSeenAt != null &&
      Date.now() - worker.lastSeenAt.getTime() < 5 * 60 * 1000

    const loggedIn =
      recentlySeen && (worker!.platformsAuth as string[]).includes(platform)

    return NextResponse.json({
      platform,
      loggedIn: !!loggedIn,
      workerConnected: !!recentlySeen,
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error"
    if (msg === "Unauthorized") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    return NextResponse.json({ platform, loggedIn: false, workerConnected: false })
  }
}
