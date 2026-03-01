import { NextResponse } from "next/server"
import { auth } from "@clerk/nextjs/server"
import { getSupermemoryClient, containerTagForUser } from "@/lib/supermemory"

export async function GET(request: Request) {
  const { userId } = await auth()
  if (!userId) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
  }

  const { searchParams } = new URL(request.url)
  const q = searchParams.get("q") || undefined

  try {
    const client = getSupermemoryClient()
    const tag = containerTagForUser(userId)

    const result = await client.profile({
      containerTag: tag,
      ...(q ? { q } : {}),
    })

    return NextResponse.json({
      profile: result.profile,
      searchResults: result.searchResults ?? null,
    })
  } catch (error) {
    console.error("[memory] Failed to get profile:", error)
    return NextResponse.json({ profile: null, searchResults: null })
  }
}

export async function POST(request: Request) {
  const { userId } = await auth()
  if (!userId) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
  }

  try {
    const body = (await request.json()) as {
      type: "preferences" | "order" | "location"
      content: string
      customId?: string
    }

    if (!body.content) {
      return NextResponse.json(
        { error: "Missing content" },
        { status: 400 }
      )
    }

    const client = getSupermemoryClient()
    const tag = containerTagForUser(userId)

    const result = await client.add({
      content: body.content,
      containerTag: tag,
      customId: body.customId,
      metadata: { type: body.type, app: "seefood" },
    })

    return NextResponse.json({ success: true, id: result.id })
  } catch (error) {
    console.error("[memory] Failed to save memory:", error)
    return NextResponse.json(
      { error: "Failed to save memory" },
      { status: 500 }
    )
  }
}
