import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { verifyWorkerToken } from "@/lib/worker-auth"
import { getDefaultCard } from "@/lib/card-vault-db"
import { getPlatformCredential } from "@/lib/platform-auth-db"

function ts() {
  return new Date().toISOString()
}

function isSystemWorker(authHeader: string | null): boolean {
  const secret = process.env.WORKER_SECRET
  return !!secret && authHeader === `Bearer ${secret}`
}

function cloudAgentsEnabled(): boolean {
  return process.env.NEXT_PUBLIC_CLOUD_AGENTS_ENABLED === "true"
}

export async function GET(request: Request) {
  const authHeader = request.headers.get("Authorization")

  let clerkId: string | undefined
  let workerTokenId: number | undefined

  if (isSystemWorker(authHeader)) {
    // ── Cloud worker path ────────────────────────────────────────────────────
    if (!cloudAgentsEnabled()) {
      console.log(
        `[${ts()}] [worker/jobs] ⛔  CLOUD WORKER BLOCKED` +
          ` — NEXT_PUBLIC_CLOUD_AGENTS_ENABLED is not 'true'.` +
          ` Set it to enable cloud agents, or use a local WORKER_TOKEN instead.`
      )
      return NextResponse.json(
        {
          error: "Cloud agents are disabled",
          hint: "Set NEXT_PUBLIC_CLOUD_AGENTS_ENABLED=true to allow cloud workers.",
        },
        { status: 503 }
      )
    }
    console.log(
      `[${ts()}] [worker/jobs] ☁️   CLOUD WORKER poll` +
        ` — scanning ALL users for pending orders`
    )
  } else {
    // ── Local worker path ────────────────────────────────────────────────────
    const workerToken = await verifyWorkerToken(authHeader)
    if (!workerToken) {
      console.log(
        `[${ts()}] [worker/jobs] ❌  UNAUTHORIZED — bad or missing token`
      )
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    clerkId = workerToken.clerkId
    workerTokenId = workerToken.id
    await prisma.workerToken.update({
      where: { id: workerTokenId },
      data: { lastSeenAt: new Date() },
    })
    console.log(
      `[${ts()}] [worker/jobs] 💻  LOCAL WORKER poll` +
        ` — user=${clerkId.slice(0, 12)}… (token #${workerTokenId})`
    )
  }

  const order = await prisma.order.findFirst({
    where: {
      status: "pending",
      ...(clerkId ? { clerkId } : {}),
    },
    orderBy: { createdAt: "asc" },
  })

  if (!order) {
    console.log(
      `[${ts()}] [worker/jobs] ⏳  No pending jobs` +
        (clerkId ? ` for user=${clerkId.slice(0, 12)}…` : ` (any user)`)
    )
    return NextResponse.json([])
  }

  const card = await getDefaultCard(order.clerkId)
  if (!card) {
    console.log(
      `[${ts()}] [worker/jobs] ⚠️   Order ${order.id} has no saved card — skipping`
    )
    return NextResponse.json([])
  }

  const creds = await getPlatformCredential(order.clerkId, order.platform)

  console.log(
    `[${ts()}] [worker/jobs] 📦  Dispatching order ${order.id}` +
      ` — platform=${order.platform}` +
      ` restaurant="${order.restaurantName}"` +
      ` user=${order.clerkId.slice(0, 12)}…` +
      ` credentials=${creds ? "✓" : "✗"}`
  )

  return NextResponse.json([
    {
      id: order.id,
      platform: order.platform,
      restaurantName: order.restaurantName,
      items: order.items,
      deliveryAddress: order.deliveryAddress,
      card: {
        card_number: card.cardNumber,
        cvv: card.cvv,
        exp_month: card.expMonth,
        exp_year: card.expYear,
        cardholder_name: card.cardholderName,
        billing_zip: card.billingZip,
        last4: card.last4,
      },
      platformCredentials: creds
        ? { email: creds.email, password: creds.password }
        : null,
    },
  ])
}
