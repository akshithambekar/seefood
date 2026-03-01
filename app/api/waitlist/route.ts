import { NextResponse } from "next/server"
import fs from "fs"
import path from "path"

const WAITLIST_PATH = path.join(process.cwd(), "waitlist.json")

function readWaitlist(): { emails: { email: string; timestamp: string }[] } {
  try {
    const raw = fs.readFileSync(WAITLIST_PATH, "utf-8")
    return JSON.parse(raw)
  } catch {
    return { emails: [] }
  }
}

function writeWaitlist(data: { emails: { email: string; timestamp: string }[] }) {
  fs.writeFileSync(WAITLIST_PATH, JSON.stringify(data, null, 2))
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { email?: string }
    const email = body.email?.trim().toLowerCase()

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Invalid email" }, { status: 400 })
    }

    const waitlist = readWaitlist()

    if (waitlist.emails.some((e) => e.email === email)) {
      return NextResponse.json({ ok: true, message: "Already on the list" })
    }

    waitlist.emails.push({ email, timestamp: new Date().toISOString() })
    writeWaitlist(waitlist)

    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

export async function GET() {
  const waitlist = readWaitlist()
  return NextResponse.json({ count: waitlist.emails.length })
}
