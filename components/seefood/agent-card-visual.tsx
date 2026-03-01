"use client"

import { CreditCard } from "lucide-react"

export function AgentCardVisual() {
  return (
    <div className="relative mx-auto w-full max-w-[320px] aspect-[1.6/1] rounded-2xl bg-foreground text-background p-6 flex flex-col justify-between overflow-hidden">
      {/* Shimmer effect */}
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent animate-shimmer" />

      <div className="flex items-start justify-between relative z-10">
        <div>
          <p className="text-[10px] uppercase tracking-widest opacity-60">
            Virtual Card
          </p>
          <p className="text-sm font-semibold mt-0.5">AgentCard</p>
        </div>
        <CreditCard className="size-6 opacity-60" />
      </div>

      <div className="relative z-10">
        <p className="font-mono text-sm tracking-[0.2em] opacity-80">
          4242 **** **** 7890
        </p>
      </div>

      <div className="flex items-end justify-between relative z-10">
        <div>
          <p className="text-[10px] uppercase tracking-wider opacity-60">
            Cardholder
          </p>
          <p className="text-xs font-medium">AI AGENT</p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wider opacity-60">
            Expires
          </p>
          <p className="text-xs font-medium">12/26</p>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-semibold uppercase tracking-wider opacity-80">
            VISA
          </p>
        </div>
      </div>
    </div>
  )
}
