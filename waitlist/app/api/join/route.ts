import { NextRequest, NextResponse } from 'next/server'
import pool, { ensureWaitlistTable } from '@/lib/db'

let tableReady = false

export async function POST(req: NextRequest) {
  let body: { email?: string }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }

  const email = (body.email ?? '').toLowerCase().trim()
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 })
  }

  if (!tableReady) {
    try {
      await ensureWaitlistTable()
      tableReady = true
    } catch (err) {
      console.error('[waitlist] ensureTable failed:', err)
      return NextResponse.json({ error: 'Service unavailable.' }, { status: 503 })
    }
  }

  try {
    await pool.query(
      `INSERT INTO "WaitlistEmail" (email) VALUES ($1) ON CONFLICT (email) DO NOTHING`,
      [email],
    )

    const { rows } = await pool.query(
      `SELECT COUNT(*)::int AS count FROM "WaitlistEmail"`,
    )
    const position: number = rows[0].count

    return NextResponse.json({ success: true, position })
  } catch (err) {
    console.error('[waitlist] insert error:', err)
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 })
  }
}
