import { NextResponse } from "next/server"
import { execFile } from "child_process"
import path from "path"

const VAULT_SCRIPT = path.join(process.cwd(), "agents", "auth", "vault_api.py")
const AGENTS_DIR = path.join(process.cwd(), "agents")

function vaultEnv() {
  return {
    ...process.env,
    VAULT_PASSPHRASE: process.env.VAULT_PASSPHRASE ?? "",
  }
}

function runVault(args: string[], stdin?: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = execFile(
      "python3",
      [VAULT_SCRIPT, ...args],
      { cwd: AGENTS_DIR, env: vaultEnv(), timeout: 15_000 },
      (error, stdout, stderr) => {
        if (stderr) console.error("[vault_api stderr]", stderr)
        if (error) return reject(error)
        resolve(stdout.trim())
      },
    )
    if (stdin && child.stdin) {
      child.stdin.write(stdin)
      child.stdin.end()
    }
  })
}

// GET /api/card → { hasCard: bool, last4?, label? }
export async function GET() {
  try {
    const raw = await runVault(["list"])
    const data = JSON.parse(raw) as { cards: Array<{ label: string; last4: string }> }
    if (data.cards.length === 0) {
      return NextResponse.json({ hasCard: false })
    }
    const first = data.cards[0]
    return NextResponse.json({ hasCard: true, last4: first.last4, label: first.label })
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

// POST /api/card → { success: bool, last4: string }
export async function POST(request: Request) {
  try {
    const body = await request.json() as {
      card_number: string
      cvv: string
      exp_month: number
      exp_year: number
      cardholder_name: string
      billing_zip: string
    }
    const raw = await runVault(["save"], JSON.stringify(body))
    const data = JSON.parse(raw) as { last4?: string; error?: string }
    if (data.error) {
      return NextResponse.json({ success: false, error: data.error }, { status: 400 })
    }
    return NextResponse.json({ success: true, last4: data.last4 })
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error"
    return NextResponse.json({ success: false, error: msg }, { status: 500 })
  }
}

// DELETE /api/card → { success: bool }
export async function DELETE(request: Request) {
  try {
    const body = await request.json() as { last4: string }
    const raw = await runVault(["delete", "--last4", body.last4])
    const data = JSON.parse(raw) as { deleted: boolean; error?: string }
    if (data.error) {
      return NextResponse.json({ success: false, error: data.error }, { status: 400 })
    }
    return NextResponse.json({ success: data.deleted })
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error"
    return NextResponse.json({ success: false, error: msg }, { status: 500 })
  }
}
