import { NextResponse } from "next/server"
import { execFile } from "child_process"
import path from "path"

const CHECK_SCRIPT = path.join(process.cwd(), "agents", "auth", "check_platform_auth.py")
const AGENTS_DIR = path.join(process.cwd(), "agents")

// GET /api/auth/status?platform=doordash → { platform, loggedIn }
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const platform = searchParams.get("platform") ?? ""

  if (!platform) {
    return NextResponse.json({ error: "Missing platform query param" }, { status: 400 })
  }

  return new Promise<NextResponse>((resolve) => {
    execFile(
      "python3",
      [CHECK_SCRIPT, "--platform", platform],
      { cwd: AGENTS_DIR, timeout: 10_000 },
      (error, stdout, stderr) => {
        if (stderr) console.error("[check_platform_auth stderr]", stderr)

        if (error) {
          // Script exits non-zero for unknown platform
          resolve(NextResponse.json({ platform, loggedIn: false }))
          return
        }

        try {
          const data = JSON.parse(stdout.trim()) as { platform: string; logged_in: boolean }
          resolve(NextResponse.json({ platform: data.platform, loggedIn: data.logged_in }))
        } catch {
          resolve(NextResponse.json({ platform, loggedIn: false }))
        }
      },
    )
  })
}
