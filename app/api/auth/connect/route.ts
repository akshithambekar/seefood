import { NextResponse } from "next/server"
import { requireUserId } from "@/lib/clerk-server"
import {
  savePlatformCredential,
  hasPlatformCredential,
  deletePlatformCredential,
} from "@/lib/platform-auth-db"

const VALID_PLATFORMS = ["doordash", "ubereats", "grubhub"]

// GET /api/auth/connect?platform=doordash → { platform, connected }
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const platform = searchParams.get("platform") ?? ""

  if (!VALID_PLATFORMS.includes(platform)) {
    return NextResponse.json({ error: "Invalid platform" }, { status: 400 })
  }

  try {
    const userId = await requireUserId()
    const connected = await hasPlatformCredential(userId, platform)
    return NextResponse.json({ platform, connected })
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}

// POST /api/auth/connect — save platform credentials
export async function POST(request: Request) {
  try {
    const userId = await requireUserId()
    const body = (await request.json()) as {
      platform: string
      email: string
      password: string
    }

    if (!VALID_PLATFORMS.includes(body.platform)) {
      return NextResponse.json({ error: "Invalid platform" }, { status: 400 })
    }
    if (!body.email?.trim() || !body.password) {
      return NextResponse.json(
        { error: "Email and password are required" },
        { status: 400 },
      )
    }

    await savePlatformCredential(userId, body.platform, body.email.trim(), body.password)
    return NextResponse.json({ ok: true })
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error"
    if (msg === "Unauthorized") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    return NextResponse.json({ error: "Failed to save credentials" }, { status: 500 })
  }
}

// DELETE /api/auth/connect — remove platform credentials
export async function DELETE(request: Request) {
  try {
    const userId = await requireUserId()
    const body = (await request.json()) as { platform: string }

    if (!VALID_PLATFORMS.includes(body.platform)) {
      return NextResponse.json({ error: "Invalid platform" }, { status: 400 })
    }

    await deletePlatformCredential(userId, body.platform)
    return NextResponse.json({ ok: true })
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error"
    if (msg === "Unauthorized") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    return NextResponse.json({ error: "Failed to remove credentials" }, { status: 500 })
  }
}
