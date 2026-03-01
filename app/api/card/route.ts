import { NextResponse } from "next/server"

export async function GET() {
  return NextResponse.json(
    { error: "Card API is deprecated. Use platform saved payment methods." },
    { status: 410 },
  )
}

export async function POST() {
  return NextResponse.json(
    { error: "Card API is deprecated. Use platform saved payment methods." },
    { status: 410 },
  )
}

export async function DELETE() {
  return NextResponse.json(
    { error: "Card API is deprecated. Use platform saved payment methods." },
    { status: 410 },
  )
}
