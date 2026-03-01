import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { verifyWorkerToken } from "@/lib/worker-auth"
import { getDefaultCard } from "@/lib/card-vault-db"

export async function GET(request: Request) {
  const workerToken = await verifyWorkerToken(request.headers.get("Authorization"))
  if (!workerToken) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  // Update lastSeenAt
  await prisma.workerToken.update({
    where: { id: workerToken.id },
    data: { lastSeenAt: new Date() },
  })

  // Get oldest pending order for this user
  const order = await prisma.order.findFirst({
    where: { clerkId: workerToken.clerkId, status: "pending" },
    orderBy: { createdAt: "asc" },
  })

  if (!order) {
    return NextResponse.json([])
  }

  // Decrypt card for payload
  const card = await getDefaultCard(workerToken.clerkId)
  if (!card) {
    return NextResponse.json([])
  }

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
    },
  ])
}
