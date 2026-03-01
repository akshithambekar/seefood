import { NextRequest, NextResponse } from "next/server"

const API_KEY = process.env.GOOGLE_MAPS_API_KEY

export async function GET(req: NextRequest) {
  const lat = req.nextUrl.searchParams.get("lat")
  const lng = req.nextUrl.searchParams.get("lng")

  if (!lat || !lng) {
    return NextResponse.json(
      { error: "lat and lng are required" },
      { status: 400 }
    )
  }

  if (!API_KEY) {
    return NextResponse.json(
      { error: "Google Maps API key not configured" },
      { status: 500 }
    )
  }

  const url = new URL(
    "https://maps.googleapis.com/maps/api/geocode/json"
  )
  url.searchParams.set("latlng", `${lat},${lng}`)
  url.searchParams.set("key", API_KEY)

  const res = await fetch(url.toString())
  const data = await res.json()

  if (data.status !== "OK") {
    return NextResponse.json(
      { error: data.error_message ?? data.status },
      { status: 502 }
    )
  }

  const address = data.results?.[0]?.formatted_address ?? ""
  return NextResponse.json({ address })
}
