import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { verifyWorkerToken } from "@/lib/worker-auth"
import { getDefaultCard } from "@/lib/card-vault-db"
import { getPlatformCredential } from "@/lib/platform-auth-db"

function isSystemWorker(authHeader: string | null): boolean {
  const secret = process.env.WORKER_SECRET
  return !!secret && authHeader === `Bearer ${secret}`
}

export async function GET(request: Request) {
  const authHeader = request.headers.get("Authorization")

  let clerkId: string | undefined
  let workerTokenId: number | undefined

  if (isSystemWorker(authHeader)) {
    // Cloud worker — processes any pending order
  } else {
    const workerToken = await verifyWorkerToken(authHeader)
    if (!workerToken) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    clerkId = workerToken.clerkId
    workerTokenId = workerToken.id
    await prisma.workerToken.update({
      where: { id: workerTokenId },
      data: { lastSeenAt: new Date() },
    })
  }

  const order = await prisma.order.findFirst({
    where: {
      status: "pending",
      ...(clerkId ? { clerkId } : {}),
    },
    orderBy: { createdAt: "asc" },
  })

  if (!order) return NextResponse.json([])

  const card = await getDefaultCard(order.clerkId)
  if (!card) return NextResponse.json([])

  const creds = await getPlatformCredential(order.clerkId, order.platform)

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
