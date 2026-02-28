import { BrowserUse } from "browser-use-sdk"
import { z } from "zod"
import { buildOrderPrompt } from "./prompt"
import type { OrderPayload, OrderResult } from "./types"

const PLATFORM_DOMAINS: Record<string, string> = {
  doordash: "doordash.com",
  ubereats: "ubereats.com",
  grubhub: "grubhub.com",
}

const OrderResultSchema = z.object({
  status: z.enum(["success", "failed", "pending"]),
  order_id: z.string().optional(),
  confirmed_total: z.number().optional(),
  estimated_delivery_minutes: z.number().optional(),
  confirmation_message: z.string().optional(),
  error: z.string().optional(),
})

function getPlatformDomain(platform: string): string {
  return PLATFORM_DOMAINS[platform] ?? `${platform}.com`
}

function getPlatformCredentials(platform: string): Record<string, string> {
  const upper = platform.toUpperCase()
  const email = process.env[`${upper}_EMAIL`] ?? process.env.FOOD_DELIVERY_EMAIL
  const password = process.env[`${upper}_PASSWORD`] ?? process.env.FOOD_DELIVERY_PASSWORD

  if (!email || !password) {
    throw new Error(
      `Missing credentials for platform "${platform}". ` +
        `Set ${upper}_EMAIL / ${upper}_PASSWORD or FOOD_DELIVERY_EMAIL / FOOD_DELIVERY_PASSWORD.`
    )
  }

  return { EMAIL: email, PASSWORD: password }
}

export async function executeOrder(order: OrderPayload): Promise<OrderResult> {
  const platform = order.platform.toLowerCase()
  const credentials = getPlatformCredentials(platform)

  const client = new BrowserUse() // reads BROWSER_USE_API_KEY from env

  const result = await client.run(buildOrderPrompt(order), {
    schema: OrderResultSchema,
    secrets: credentials,
    allowedDomains: [getPlatformDomain(platform)],
    thinking: true,
    timeout: 300_000, // 5 min
  })

  return result.output
}
