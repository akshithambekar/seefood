import crypto from "crypto"
import { prisma } from "./db"

const VAULT_MASTER_KEY = process.env.VAULT_MASTER_KEY ?? ""
const SALT = "seefood_vault_v1"
const KEY_LEN = 32

function deriveKey(clerkId: string): Buffer {
  return crypto.pbkdf2Sync(
    VAULT_MASTER_KEY + clerkId,
    SALT,
    480_000,
    KEY_LEN,
    "sha256",
  )
}

function encrypt(plaintext: string, key: Buffer): string {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv)
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()])
  const authTag = cipher.getAuthTag()
  return Buffer.concat([iv, authTag, encrypted]).toString("base64")
}

function decrypt(encoded: string, key: Buffer): string {
  const buf = Buffer.from(encoded, "base64")
  const iv = buf.subarray(0, 12)
  const authTag = buf.subarray(12, 28)
  const ciphertext = buf.subarray(28)
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv)
  decipher.setAuthTag(authTag)
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8")
}

export interface CardInput {
  card_number: string
  cvv: string
  exp_month: number
  exp_year: number
  cardholder_name: string
  billing_zip: string
}

export interface CardSummary {
  last4: string
  label: string
  expMonth: number
  expYear: number
  cardholderName: string
  billingZip: string
}

export interface PlaintextCard extends CardSummary {
  cardNumber: string
  cvv: string
}

export async function saveCard(clerkId: string, data: CardInput): Promise<string> {
  const key = deriveKey(clerkId)
  const last4 = data.card_number.replace(/\s/g, "").slice(-4)

  await prisma.userCard.upsert({
    where: { clerkId_last4: { clerkId, last4 } },
    create: {
      clerkId,
      label: `Card •••• ${last4}`,
      cardNumberEnc: encrypt(data.card_number.replace(/\s/g, ""), key),
      cvvEnc: encrypt(data.cvv, key),
      expMonth: data.exp_month,
      expYear: data.exp_year,
      cardholderName: data.cardholder_name,
      billingZip: data.billing_zip,
      last4,
    },
    update: {
      cardNumberEnc: encrypt(data.card_number.replace(/\s/g, ""), key),
      cvvEnc: encrypt(data.cvv, key),
      expMonth: data.exp_month,
      expYear: data.exp_year,
      cardholderName: data.cardholder_name,
      billingZip: data.billing_zip,
    },
  })

  return last4
}

export async function listCards(clerkId: string): Promise<CardSummary[]> {
  const rows = await prisma.userCard.findMany({ where: { clerkId }, orderBy: { createdAt: "asc" } })
  return rows.map((r) => ({
    last4: r.last4,
    label: r.label,
    expMonth: r.expMonth,
    expYear: r.expYear,
    cardholderName: r.cardholderName,
    billingZip: r.billingZip,
  }))
}

export async function getDefaultCard(clerkId: string): Promise<PlaintextCard | null> {
  const row = await prisma.userCard.findFirst({ where: { clerkId }, orderBy: { createdAt: "asc" } })
  if (!row) return null
  const key = deriveKey(clerkId)
  return {
    last4: row.last4,
    label: row.label,
    expMonth: row.expMonth,
    expYear: row.expYear,
    cardholderName: row.cardholderName,
    billingZip: row.billingZip,
    cardNumber: decrypt(row.cardNumberEnc, key),
    cvv: decrypt(row.cvvEnc, key),
  }
}

export async function deleteCard(clerkId: string, last4: string): Promise<boolean> {
  try {
    await prisma.userCard.delete({ where: { clerkId_last4: { clerkId, last4 } } })
    return true
  } catch {
    return false
  }
}
