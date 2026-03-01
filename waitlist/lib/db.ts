import { Pool } from 'pg'

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : undefined,
})

// Idempotent — safe even if the main app already created the table via Prisma migrations.
export async function ensureWaitlistTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS "WaitlistEmail" (
      id        SERIAL PRIMARY KEY,
      email     VARCHAR(255) UNIQUE NOT NULL,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `)
}

export default pool
