import { NextResponse } from "next/server"
import { requireUserId } from "@/lib/clerk-server"
import { saveCard, listCards, deleteCard } from "@/lib/card-vault-db"

// GET /api/card → { hasCard: bool, last4?, label? }
export async function GET() {
  try {
    const userId = await requireUserId()
    const cards = await listCards(userId)
    if (cards.length === 0) {
      return NextResponse.json({ hasCard: false })
    }
    const first = cards[0]
    return NextResponse.json({ hasCard: true, last4: first.last4, label: first.label })
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error"
    if (msg === "Unauthorized") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

// POST /api/card → { success: bool, last4: string }
export async function POST(request: Request) {
  try {
    const userId = await requireUserId()
    const body = (await request.json()) as {
      card_number: string
      cvv: string
      exp_month: number
      exp_year: number
      cardholder_name: string
      billing_zip: string
    }
    const last4 = await saveCard(userId, body)
    return NextResponse.json({ success: true, last4 })
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error"
    if (msg === "Unauthorized") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    return NextResponse.json({ success: false, error: msg }, { status: 500 })
  }
}

// DELETE /api/card → { success: bool }
export async function DELETE(request: Request) {
  try {
    const userId = await requireUserId()
    const body = (await request.json()) as { last4: string }
    const deleted = await deleteCard(userId, body.last4)
    return NextResponse.json({ success: deleted })
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error"
    if (msg === "Unauthorized") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    return NextResponse.json({ success: false, error: msg }, { status: 500 })
  }
}
