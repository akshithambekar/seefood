"use client"

import { useState } from "react"

type OrderResult = {
  status: "success" | "failed" | "pending"
  order_id?: string
  confirmed_total?: number
  estimated_delivery_minutes?: number
  confirmation_message?: string
  error?: string
}

export default function Home() {
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<OrderResult | null>(null)

  async function runTestOrder() {
    setLoading(true)
    setResult(null)

    try {
      const response = await fetch("/api/order", { method: "POST" })
      const data = (await response.json()) as OrderResult
      setResult(data)
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unexpected request failure"
      setResult({ status: "failed", error: message })
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <section className="mx-auto flex min-h-screen w-full max-w-3xl flex-col justify-center gap-8 px-6 py-16">
        <div className="space-y-3">
          <p className="text-xs uppercase tracking-[0.25em] text-zinc-400">Seefood Agent Sandbox</p>
          <h1 className="text-4xl font-semibold tracking-tight">Order Execution Test</h1>
          <p className="max-w-2xl text-zinc-300">
            Trigger the order execution agent with a safe fake payload. No account fields are required
            in this UI.
          </p>
        </div>

        <button
          type="button"
          onClick={runTestOrder}
          disabled={loading}
          className="w-fit rounded-full bg-emerald-400 px-6 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "Running..." : "Run Test Order"}
        </button>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">
          <p className="mb-3 text-xs uppercase tracking-[0.2em] text-zinc-400">Latest Result</p>
          <pre className="overflow-x-auto whitespace-pre-wrap text-sm text-zinc-100">
            {result ? JSON.stringify(result, null, 2) : "No result yet."}
          </pre>
        </div>
      </section>
    </main>
  )
}
