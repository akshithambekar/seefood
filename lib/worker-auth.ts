import crypto from "crypto"
import { prisma } from "./db"
import type { WorkerToken } from "@prisma/client"

export function generateToken(): string {
  return crypto.randomBytes(32).toString("hex")
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex")
}

export async function verifyWorkerToken(
  authHeader: string | null,
  clerkId?: string,
): Promise<WorkerToken | null> {
  if (!authHeader?.startsWith("Bearer ")) return null
  const token = authHeader.slice(7)
  if (!token) return null

  const hash = hashToken(token)
  const record = await prisma.workerToken.findFirst({ where: { tokenHash: hash } })
  if (!record) return null
  if (clerkId && record.clerkId !== clerkId) return null
  return record
}
