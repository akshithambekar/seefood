"use client"

import { useEffect, useRef, useState, useCallback } from "react"
import { X, Loader2, CheckCircle2, AlertCircle, Bot } from "lucide-react"

const PLATFORM_LABELS: Record<string, string> = {
  doordash: "DoorDash",
  ubereats:  "Uber Eats",
  grubhub:   "Grubhub",
}

const PLATFORM_COLORS: Record<string, string> = {
  doordash: "bg-red-500",
  ubereats:  "bg-black",
  grubhub:   "bg-orange-500",
}

interface Props {
  orderId: string | null
  platform?: string
  open: boolean
  onClose: () => void
}

type OrderStatus = "pending" | "processing" | "completed" | "failed"

export function AgentStreamPanel({ orderId, platform, open, onClose }: Props) {
  const [logs, setLogs]     = useState<string[]>([])
  const [status, setStatus] = useState<OrderStatus>("pending")
  const scrollRef           = useRef<HTMLDivElement>(null)
  const prevLogLen          = useRef(0)

  const poll = useCallback(async () => {
    if (!orderId) return
    try {
      const res = await fetch(`/api/order/${orderId}`)
      if (!res.ok) return
      const data = await res.json() as {
        status: OrderStatus
        logs?: string[]
      }
      setStatus(data.status)
      if (Array.isArray(data.logs)) setLogs(data.logs)
    } catch {
      // network hiccup — ignore
    }
  }, [orderId])

  // Start polling as soon as we have an orderId (regardless of open state)
  useEffect(() => {
    if (!orderId) return
    poll()
    const id = setInterval(poll, 2000)
    return () => clearInterval(id)
  }, [orderId, poll])

  // Auto-scroll to bottom when new log lines arrive and panel is open
  useEffect(() => {
    if (!open) return
    if (logs.length === prevLogLen.current) return
    prevLogLen.current = logs.length
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [logs, open])

  if (!open) return null

  const isActive = status === "pending" || status === "processing"
  const dotColor = platform ? (PLATFORM_COLORS[platform] ?? "bg-muted-foreground") : "bg-muted-foreground"
  const platformLabel = platform ? (PLATFORM_LABELS[platform] ?? platform) : null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center pointer-events-none">
      {/* Mobile backdrop */}
      <div
        className="absolute inset-0 pointer-events-auto sm:hidden bg-black/20"
        onClick={onClose}
      />

      <div
        className={`
          pointer-events-auto relative w-full max-w-sm
          sm:absolute sm:bottom-6 sm:right-6 sm:w-[340px]
          rounded-t-2xl sm:rounded-2xl
          border border-border bg-[#0d0d0d]
          shadow-2xl flex flex-col overflow-hidden
          animate-in slide-in-from-bottom-4 duration-300
        `}
      >
        {/* ── Header (macOS-style terminal) ── */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <div className="flex items-center gap-3">
            {/* Traffic lights */}
            <div className="flex gap-1.5">
              <button
                onClick={onClose}
                className="size-3 rounded-full bg-[#ff5f57] hover:opacity-80 transition-opacity"
                aria-label="Close"
              />
              <div className="size-3 rounded-full bg-[#febc2e]" />
              <div className="size-3 rounded-full bg-[#28c840]" />
            </div>
            <div className="flex items-center gap-2">
              {platformLabel && (
                <span className={`size-2 rounded-full ${dotColor} ${isActive ? "animate-pulse" : ""}`} />
              )}
              <span className="text-[11px] font-mono font-medium text-white/60 tracking-wide">
                {platformLabel ? `${platformLabel} agent` : "Agent activity"}
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-md p-1 text-white/30 hover:text-white/70 transition-colors"
            aria-label="Close panel"
          >
            <X className="size-3.5" />
          </button>
        </div>

        {/* ── Log body ── */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto max-h-60 px-3 py-2.5 font-mono text-[11px] leading-[1.6] space-y-0.5"
        >
          {logs.length === 0 ? (
            <div className="flex items-center justify-center py-8 gap-2 text-white/20">
              {isActive ? (
                <>
                  <Loader2 className="size-3 animate-spin" />
                  <span>Waiting for agent…</span>
                </>
              ) : (
                <span>No activity recorded</span>
              )}
            </div>
          ) : (
            logs.map((line, i) => (
              <div key={i} className="flex gap-2.5 min-w-0 group">
                <span className="shrink-0 text-white/20 select-none w-5 text-right">
                  {i + 1}
                </span>
                <span className="text-green-400/80 min-w-0 break-words">
                  {line}
                </span>
              </div>
            ))
          )}
        </div>

        {/* ── Footer ── */}
        <div className="px-4 py-2 border-t border-white/10 flex items-center justify-between">
          {status === "completed" ? (
            <span className="flex items-center gap-1.5 text-[10px] text-green-400">
              <CheckCircle2 className="size-3" />
              Order complete
            </span>
          ) : status === "failed" ? (
            <span className="flex items-center gap-1.5 text-[10px] text-red-400">
              <AlertCircle className="size-3" />
              Order failed
            </span>
          ) : (
            <span className="text-[10px] text-white/30">
              {status === "processing" ? "Agent browsing…" : "Queued"}
            </span>
          )}
          {isActive && (
            <span className="flex items-center gap-1 text-[10px] text-white/30">
              <Loader2 className="size-2.5 animate-spin" />
              live
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

/**
 * Floating toggle button — shown when the panel is closed.
 * Place this wherever you want the reopen affordance.
 */
export function AgentStreamToggle({
  onClick,
  isActive,
  platform,
}: {
  onClick: () => void
  isActive: boolean
  platform?: string
}) {
  const dotColor = platform ? (PLATFORM_COLORS[platform] ?? "bg-muted-foreground") : "bg-muted-foreground"

  return (
    <button
      onClick={onClick}
      className="flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium text-muted-foreground shadow-sm hover:text-foreground hover:border-foreground/30 transition-colors"
    >
      <div className="relative size-3.5 shrink-0">
        <Bot className="size-3.5" />
        {isActive && (
          <span className={`absolute -top-px -right-px size-1.5 rounded-full ${dotColor} animate-pulse`} />
        )}
      </div>
      View agent
    </button>
  )
}
