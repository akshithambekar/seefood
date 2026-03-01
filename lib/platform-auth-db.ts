import crypto from "crypto"
import { prisma } from "./db"

const VAULT_MASTER_KEY = process.env.VAULT_MASTER_KEY ?? ""
const SALT = "seefood_platform_v1"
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

export async function savePlatformCredential(
  clerkId: string,
  platform: string,
  email: string,
  password: string,
): Promise<void> {
  const key = deriveKey(clerkId)
  await prisma.platformCredential.upsert({
    where: { clerkId_platform: { clerkId, platform } },
    create: {
      clerkId,
      platform,
      emailEnc: encrypt(email, key),
      passwordEnc: encrypt(password, key),
    },
    update: {
      emailEnc: encrypt(email, key),
      passwordEnc: encrypt(password, key),
    },
  })
}

export async function getPlatformCredential(
  clerkId: string,
  platform: string,
): Promise<{ email: string; password: string } | null> {
  const row = await prisma.platformCredential.findUnique({
    where: { clerkId_platform: { clerkId, platform } },
  })
  if (!row) return null
  const key = deriveKey(clerkId)
  return {
    email: decrypt(row.emailEnc, key),
    password: decrypt(row.passwordEnc, key),
  }
}

export async function hasPlatformCredential(
  clerkId: string,
  platform: string,
): Promise<boolean> {
  const count = await prisma.platformCredential.count({
    where: { clerkId, platform },
  })
  return count > 0
}

export async function deletePlatformCredential(
  clerkId: string,
  platform: string,
): Promise<void> {
  await prisma.platformCredential.deleteMany({ where: { clerkId, platform } })
}
