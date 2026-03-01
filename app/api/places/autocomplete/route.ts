import { NextRequest, NextResponse } from "next/server"

const API_KEY = process.env.GOOGLE_MAPS_API_KEY

export async function GET(req: NextRequest) {
  const input = req.nextUrl.searchParams.get("input")
  if (!input || input.trim().length < 2) {
    return NextResponse.json({ predictions: [] })
  }

  if (!API_KEY) {
    return NextResponse.json(
      { error: "Google Maps API key not configured" },
      { status: 500 }
    )
  }

  const url = new URL(
    "https://maps.googleapis.com/maps/api/place/autocomplete/json"
  )
  url.searchParams.set("input", input)
  url.searchParams.set("types", "address")
  url.searchParams.set("key", API_KEY)

  const res = await fetch(url.toString())
  const data = await res.json()

  if (data.status !== "OK" && data.status !== "ZERO_RESULTS") {
    return NextResponse.json(
      { error: data.error_message ?? data.status },
      { status: 502 }
    )
  }

  const predictions = (data.predictions ?? []).map(
    (p: { description: string; place_id: string; structured_formatting: { main_text: string; secondary_text: string } }) => ({
      description: p.description,
      placeId: p.place_id,
      mainText: p.structured_formatting.main_text,
      secondaryText: p.structured_formatting.secondary_text,
    })
  )

  return NextResponse.json({ predictions })
}
