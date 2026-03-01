import { NextResponse } from "next/server"
import { spawn } from "child_process"
import path from "path"
import { prisma } from "@/lib/db"
import { requireUserId } from "@/lib/clerk-server"
import { appendOrderLogs } from "@/lib/order-logs"
import { getPlatformCredential } from "@/lib/platform-auth-db"

interface RunnerResult {
  success: boolean
  order_id?: string | null
  total_charged?: string | null
  estimated_delivery_minutes?: number | null
  error?: string | null
}

function startDirectOrderAgent(input: {
  orderId: string
  platform: string
  restaurantName: string
  deliveryAddress: string
  items: { name: string; quantity: number; customizations?: string }[]
  platformCredentials: { email: string; password: string } | null
}) {
  const runnerPath = path.join(process.cwd(), "agents", "order_runner.py")
  const payload = JSON.stringify({
    request: {
      platform: input.platform,
      restaurant_name: input.restaurantName,
      delivery_address: input.deliveryAddress,
      items: input.items,
      tip_percentage: 15,
    },
    platformCredentials: input.platformCredentials,
  })

  const child = spawn("python3", [runnerPath], {
    cwd: path.join(process.cwd(), "agents"),
    env: {
      ...process.env,
      ORDER_PAYLOAD: payload,
      PYTHONUNBUFFERED: "1",
      HEADLESS: "false",
    },
  })

  void prisma.order.update({
    where: { id: input.orderId },
    data: { status: "processing", startedAt: new Date() },
  })

  let stdout = ""
  let stderrBuf = ""

  child.stdout.on("data", (chunk: Buffer) => {
    const text = chunk.toString()
    stdout += text
    const lines = text.split("\n").map((l) => l.trim()).filter(Boolean)
    if (lines.length) appendOrderLogs(input.orderId, lines)
  })

  child.stderr.on("data", (chunk: Buffer) => {
    const text = chunk.toString()
    stderrBuf += text
    const lines = text.split("\n").map((l) => l.trim()).filter(Boolean)
    if (lines.length) appendOrderLogs(input.orderId, lines)
  })

  child.on("error", async (err: Error) => {
    await prisma.order.update({
      where: { id: input.orderId },
      data: {
        status: "failed",
        result: { success: false, error: `Failed to launch local agent: ${err.message}` },
        completedAt: new Date(),
      },
    })
  })

  child.on("close", async (code: number | null) => {
    let parsed: RunnerResult | null = null
    try {
      const last = stdout
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean)
        .at(-1)
      if (last) parsed = JSON.parse(last) as RunnerResult
    } catch {
      parsed = null
    }

    if (!parsed) {
      await prisma.order.update({
        where: { id: input.orderId },
        data: {
          status: "failed",
          result: {
            success: false,
            error: `Local agent exited without valid result (code ${code ?? "unknown"}).`,
          },
          completedAt: new Date(),
        },
      })
      if (stderrBuf.trim()) {
        appendOrderLogs(input.orderId, stderrBuf.split("\n").map((l) => l.trim()).filter(Boolean).slice(-20))
      }
      return
    }

    await prisma.order.update({
      where: { id: input.orderId },
      data: {
        status: parsed.success ? "completed" : "failed",
        result: {
          success: parsed.success,
          order_id: parsed.order_id ?? null,
          total_charged: parsed.total_charged ?? null,
          estimated_delivery_minutes: parsed.estimated_delivery_minutes ?? null,
          error: parsed.error ?? null,
        },
        completedAt: new Date(),
      },
    })
  })
}

export async function POST(request: Request) {
  try {
    const userId = await requireUserId()
    const body = (await request.json()) as {
      platform: string
      restaurant_name: string
      items: { name: string; quantity: number; customizations?: string }[]
      delivery_address: string
      estimated_price?: number
      estimated_delivery_time?: number
      payment_method?: string
    }

    if (!body.platform || !body.restaurant_name || !body.items?.length || !body.delivery_address) {
      return NextResponse.json(
        { error: "Missing required fields: platform, restaurant_name, items, delivery_address" },
        { status: 400 },
      )
    }

    const order = await prisma.order.create({
      data: {
        clerkId: userId,
        status: "pending",
        platform: body.platform,
        restaurantName: body.restaurant_name,
        items: body.items,
        deliveryAddress: body.delivery_address,
      },
    })

    const platformCredentials = await getPlatformCredential(userId, body.platform)
    appendOrderLogs(order.id, ["Launching local BrowserUse order agent..."])
    startDirectOrderAgent({
      orderId: order.id,
      platform: body.platform,
      restaurantName: body.restaurant_name,
      deliveryAddress: body.delivery_address,
      items: body.items,
      platformCredentials,
    })

    return NextResponse.json({ orderId: order.id, status: "pending" })
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error"
    if (msg === "Unauthorized") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
