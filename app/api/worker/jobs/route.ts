import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { verifyWorkerToken } from "@/lib/worker-auth"
import { getPlatformCredential } from "@/lib/platform-auth-db"

function ts() {
  return new Date().toISOString()
}

export async function GET(request: Request) {
  const authHeader = request.headers.get("Authorization")

  const workerToken = await verifyWorkerToken(authHeader)
  if (!workerToken) {
    console.log(
      `[${ts()}] [worker/jobs] ❌  UNAUTHORIZED — local WORKER_TOKEN required`
    )
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  const clerkId = workerToken.clerkId
  await prisma.workerToken.update({
    where: { id: workerToken.id },
    data: { lastSeenAt: new Date() },
  })
  console.log(
    `[${ts()}] [worker/jobs] 💻  LOCAL WORKER poll` +
      ` — user=${clerkId.slice(0, 12)}… (token #${workerToken.id})`
  )

  const pendingOrders = await prisma.order.findMany({
    where: {
      status: "pending",
      clerkId,
    },
    orderBy: { createdAt: "asc" },
    take: 25,
  })

  if (!pendingOrders.length) {
    console.log(
      `[${ts()}] [worker/jobs] ⏳  No pending jobs` +
        ` for user=${clerkId.slice(0, 12)}…`
    )
    return NextResponse.json([])
  }

  for (const order of pendingOrders) {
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
        platformCredentials: creds
          ? { email: creds.email, password: creds.password }
          : null,
      },
    ])
  }

  console.log(
    `[${ts()}] [worker/jobs] ⏳  No dispatchable pending jobs` +
      ` for user=${clerkId.slice(0, 12)}…`
  )
  return NextResponse.json([])
}
