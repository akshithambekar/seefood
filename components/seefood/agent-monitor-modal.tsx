"use client"

import { useEffect, useRef, useState, useCallback } from "react"
import { Bot, X, ChevronDown, Loader2, Clock, CheckCircle2, AlertCircle } from "lucide-react"
import type { ActiveOrder } from "@/app/api/worker/active/route"

const PLATFORM_LABELS: Record<string, string> = {
  doordash: "DoorDash",
  ubereats: "UberEats",
  grubhub: "Grubhub",
}

const PLATFORM_COLORS: Record<string, string> = {
  doordash:  "bg-red-500",
  ubereats:  "bg-black",
  grubhub:   "bg-orange-500",
}

function elapsed(iso: string): string {
  const secs = Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  if (secs < 60) return `${secs}s ago`
  const mins = Math.floor(secs / 60)
  return `${mins}m ${secs % 60}s ago`
}

function useElapsedTick(active: boolean) {
  const [, setTick] = useState(0)
  useEffect(() => {
    if (!active) return
    const id = setInterval(() => setTick((t) => t + 1), 1000)
    return () => clearInterval(id)
  }, [active])
}

interface Props {
  open: boolean
  onClose: () => void
  /** Called when cloud becomes active — lets parent auto-open the modal */
  onActiveChange?: (hasActive: boolean) => void
}

export function AgentMonitorModal({ open, onClose, onActiveChange }: Props) {
  const [orders, setOrders] = useState<ActiveOrder[]>([])
  const [cloudEnabled, setCloudEnabled] = useState(false)
  const [lastPoll, setLastPoll] = useState<Date | null>(null)
  const prevHasActive = useRef(false)
  useElapsedTick(open)

  const poll = useCallback(async () => {
    try {
      const res = await fetch("/api/worker/active")
      if (!res.ok) return
      const data = await res.json() as { orders: ActiveOrder[]; cloudEnabled: boolean }
      setOrders(data.orders)
      setCloudEnabled(data.cloudEnabled)
      setLastPoll(new Date())

      const hasActive = data.orders.length > 0
      if (hasActive !== prevHasActive.current) {
        prevHasActive.current = hasActive
        onActiveChange?.(hasActive)
      }
    } catch {
      // network error — silently ignore
    }
  }, [onActiveChange])

  // Start polling when mounted; also poll immediately
  useEffect(() => {
    poll()
    const id = setInterval(poll, 2000)
    return () => clearInterval(id)
  }, [poll])

  if (!open) return null

  const processing = orders.filter((o) => o.status === "processing")
  const pending    = orders.filter((o) => o.status === "pending")

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center pointer-events-none">
      {/* backdrop — only on small screens so it doesn't block the whole app */}
      <div
        className="absolute inset-0 pointer-events-auto sm:hidden"
        onClick={onClose}
      />

      <div
        className={`
          pointer-events-auto relative w-full max-w-sm
          sm:absolute sm:bottom-6 sm:right-6 sm:w-80
          rounded-t-2xl sm:rounded-2xl border border-border
          bg-background shadow-2xl
          flex flex-col overflow-hidden
          animate-in slide-in-from-bottom-4 duration-300
        `}
      >
        {/* ── Header ── */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <div className="flex items-center gap-2">
            <div className="relative size-4">
              <Bot className="size-4 text-foreground" />
              {orders.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-green-500 animate-pulse" />
              )}
            </div>
            <span className="text-sm font-semibold text-foreground">
              Active Agents
            </span>
            <span
              className={`
                text-[10px] font-medium px-1.5 py-0.5 rounded-full
                ${cloudEnabled
                  ? "bg-green-500/15 text-green-600 dark:text-green-400"
                  : "bg-yellow-500/15 text-yellow-600 dark:text-yellow-400"}
              `}
            >
              {cloudEnabled ? "☁ cloud" : "💻 local"}
            </span>
          </div>
          <button
            onClick={onClose}
            className="rounded-md p-1 text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
            aria-label="Close agent monitor"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* ── Body ── */}
        <div className="flex-1 overflow-y-auto max-h-[32rem] p-3 flex flex-col gap-2">
          {orders.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 gap-2 text-muted-foreground">
              <CheckCircle2 className="size-6 opacity-40" />
              <p className="text-xs text-center">
                No active agents right now.<br />Place an order to see agents in action.
              </p>
            </div>
          ) : (
            <>
              {processing.length > 0 && (
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground px-1">
                  Processing
                </p>
              )}
              {processing.map((o) => (
                <OrderRow key={o.id} order={o} />
              ))}

              {pending.length > 0 && (
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground px-1 mt-1">
                  Queued
                </p>
              )}
              {pending.map((o) => (
                <OrderRow key={o.id} order={o} />
              ))}
            </>
          )}
        </div>

        {/* ── Footer ── */}
        <div className="px-4 py-2 border-t border-border flex items-center justify-between">
          <span className="text-[10px] text-muted-foreground/60">
            {lastPoll
              ? `Updated ${elapsed(lastPoll.toISOString())}`
              : "Connecting…"}
          </span>
          <span className="text-[10px] text-muted-foreground/60 flex items-center gap-1">
            <Loader2 className="size-2.5 animate-spin" />
            live
          </span>
        </div>
      </div>
    </div>
  )
}

function OrderRow({ order }: { order: ActiveOrder }) {
  const isProcessing = order.status === "processing"
  const sinceIso = isProcessing && order.startedAt ? order.startedAt : order.createdAt
  const dotColor  = PLATFORM_COLORS[order.platform] ?? "bg-muted-foreground"
  const label     = PLATFORM_LABELS[order.platform] ?? order.platform
  const liveUrl   = isProcessing ? order.liveViewUrl : null

  return (
    <div className="rounded-xl border border-border bg-secondary/30 overflow-hidden">
      {/* Order info row */}
      <div className="flex items-start gap-2.5 px-3 py-2.5">
        <span className={`mt-0.5 size-2 rounded-full shrink-0 ${dotColor} ${isProcessing ? "animate-pulse" : ""}`} />

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-foreground truncate">
              {order.restaurantName}
            </p>
            <span
              className={`shrink-0 text-[10px] font-medium rounded-full px-2 py-0.5 ${
                isProcessing
                  ? "bg-blue-500/15 text-blue-600 dark:text-blue-400"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {isProcessing ? "running" : "queued"}
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {label} · {order.itemCount} item{order.itemCount !== 1 ? "s" : ""}
          </p>
          <p className="text-[10px] text-muted-foreground/60 flex items-center gap-0.5 mt-1">
            <Clock className="size-2.5" />
            {elapsed(sinceIso)}
          </p>
        </div>

        {isProcessing ? (
          <Loader2 className="size-3.5 shrink-0 mt-0.5 text-muted-foreground/50 animate-spin" />
        ) : (
          <AlertCircle className="size-3.5 shrink-0 mt-0.5 text-muted-foreground/30" />
        )}
      </div>

      {liveUrl && <LivePreview url={liveUrl} title={order.restaurantName} />}
    </div>
  )
}

function LivePreview({ url, title }: { url: string; title: string }) {
  const [hidden, setHidden] = useState(false)
  if (hidden) return null
  return (
    <div className="border-t border-border">
      <iframe
        src={url}
        title={`Live view — ${title}`}
        className="w-full h-40 block"
        sandbox="allow-scripts allow-same-origin allow-forms"
        onError={() => setHidden(true)}
      />
    </div>
  )
}
