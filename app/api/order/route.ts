import { NextResponse } from "next/server"
import { execFile } from "child_process"
import path from "path"
import { executeOrder, type OrderPayload } from "@/lib/order-execution"
import type { OrderResult } from "@/lib/order-execution/types"

function runPythonOrderAgent(order: OrderPayload, cardId: string): Promise<OrderResult> {
  return new Promise((resolve) => {
    const scriptPath = path.join(process.cwd(), "agents", "order_agent.py")

    const itemArgs = order.items.map((i) =>
      i.customizations
        ? `${i.name}:${i.quantity}:${i.customizations}`
        : `${i.name}:${i.quantity}`
    )

    const args = [
      scriptPath,
      "--platform", order.platform,
      "--restaurant", order.restaurant_name,
      "--address", order.delivery_address,
      "--card-id", cardId,
      "--items", ...itemArgs,
    ]

    const env = {
      ...process.env,
      BROWSER_USE_API_KEY: process.env.BROWSER_USE_API_KEY ?? "",
      BROWSER_USE_MODEL: process.env.BROWSER_USE_MODEL ?? "bu-1-0",
      BROWSER_USE_PROFILE_ID: process.env.BROWSER_USE_PROFILE_ID ?? "",
    }

    execFile("python3", args, { cwd: path.join(process.cwd(), "agents"), env, timeout: 300_000 }, (error, stdout, stderr) => {
      if (stderr) console.error("[order_agent stderr]", stderr)

      if (error) {
        resolve({ status: "failed", error: error.message })
        return
      }

      try {
        const raw = JSON.parse(stdout.trim()) as {
          success: boolean
          order_id?: string
          estimated_delivery_minutes?: number
          total_charged?: string
          error?: string
        }
        resolve({
          status: raw.success ? "success" : "failed",
          order_id: raw.order_id ?? undefined,
          confirmed_total: raw.total_charged
            ? parseFloat(raw.total_charged.replace(/[^0-9.]/g, ""))
            : undefined,
          estimated_delivery_minutes: raw.estimated_delivery_minutes ?? undefined,
          error: raw.error ?? undefined,
        })
      } catch {
        resolve({ status: "failed", error: "Failed to parse order agent output" })
      }
    })
  })
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as OrderPayload

    if (!body.platform || !body.restaurant_name || !body.items?.length || !body.delivery_address) {
      return NextResponse.json(
        { status: "failed", error: "Missing required fields: platform, restaurant_name, items, delivery_address" },
        { status: 400 }
      )
    }

    const agentCardId = process.env.AGENT_CARD_ID
    if (agentCardId) {
      const result = await runPythonOrderAgent(body, agentCardId)
      return NextResponse.json(result)
    }

    const result = await executeOrder(body)
    return NextResponse.json(result)
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error"
    return NextResponse.json({ status: "failed", error: message }, { status: 500 })
  }
}
