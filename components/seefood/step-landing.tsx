"use client"

import { ArrowRight } from "lucide-react"

interface StepLandingProps {
  onStart: () => void
}

export function StepLanding({ onStart }: StepLandingProps) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[80dvh] px-6 select-none">
      <div className="flex flex-col items-center gap-6">
        <h1 className="font-serif text-7xl tracking-tight text-foreground">
          SeeFood
        </h1>
        <p className="font-serif italic text-2xl text-muted-foreground">
          See food, eat food
        </p>
      </div>

      <button
        onClick={onStart}
        className="mt-16 group flex items-center gap-2 text-sm font-medium text-foreground/70 hover:text-foreground transition-colors"
      >
        Start ordering
        <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
      </button>
    </div>
  )
}
