"use client"

import { ArrowRight, Search, BarChart3, ShoppingCart } from "lucide-react"
import { Button } from "@/components/ui/button"

interface StepLandingProps {
  onStart: () => void
}

const steps = [
  {
    icon: Search,
    title: "Search",
    description:
      "Tell us what you want. We search DoorDash, Uber Eats, and Grubhub simultaneously.",
  },
  {
    icon: BarChart3,
    title: "Compare",
    description:
      "AI ranks every result by price, speed, and rating with weighted scoring you control.",
  },
  {
    icon: ShoppingCart,
    title: "Order",
    description:
      "Pick your dish. Your agent opens the site, adds to cart, pays, and confirms\u2009\u2014\u2009hands-free.",
  },
]

const platforms = ["DoorDash", "Uber\u00a0Eats", "Grubhub"]

export function StepLanding({ onStart }: StepLandingProps) {
  return (
    <div className="flex flex-col items-center select-none">
      {/* ── Hero ── */}
      <section className="flex flex-col items-center justify-center min-h-[85dvh] w-full max-w-lg px-6 mx-auto">
        <div className="flex flex-col items-center gap-4 text-center">
          <h1 className="font-serif text-7xl tracking-tight text-foreground sm:text-8xl">
            SeeFood
          </h1>
          <p className="font-serif italic text-2xl text-muted-foreground">
            See food, eat food
          </p>
          <p className="mt-2 max-w-sm text-base leading-relaxed text-muted-foreground text-balance">
            Tell us what you&apos;re craving. Your AI agent searches every
            delivery platform, finds the best match, and places the order
            for&nbsp;you.
          </p>
        </div>

        <div className="mt-10 flex w-full max-w-xs flex-col items-center gap-3">
          <Button
            onClick={onStart}
            className="h-12 w-full rounded-xl text-base font-semibold gap-2 group"
          >
            Start ordering
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
          </Button>
          <p className="text-xs text-muted-foreground/70">
            No signup required to browse
          </p>
        </div>
      </section>

      {/* ── How it works ── */}
      <section className="w-full border-t border-border bg-secondary/30">
        <div className="mx-auto flex w-full max-w-lg flex-col gap-8 px-6 py-16">
          <div className="flex flex-col items-center gap-1 text-center">
            <h2 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">
              How it works
            </h2>
          </div>

          <div className="flex flex-col gap-5">
            {steps.map((step, i) => (
              <div
                key={step.title}
                className="flex items-start gap-4 rounded-xl border border-border bg-card p-5"
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-foreground text-background">
                  <span className="text-sm font-bold">{i + 1}</span>
                </div>
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <step.icon className="size-4 text-foreground" />
                    <h3 className="text-sm font-semibold text-foreground">
                      {step.title}
                    </h3>
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {step.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Platforms ── */}
      <section className="w-full border-t border-border">
        <div className="mx-auto flex w-full max-w-lg flex-col items-center gap-6 px-6 py-14">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
            Live results from 3 platforms
          </p>
          <div className="flex items-center gap-6">
            {platforms.map((name) => (
              <span
                key={name}
                className="text-lg font-semibold tracking-tight text-foreground/70"
              >
                {name}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ── Bottom CTA ── */}
      <section className="w-full border-t border-border bg-secondary/30">
        <div className="mx-auto flex w-full max-w-lg flex-col items-center gap-4 px-6 py-14">
          <p className="font-serif italic text-lg text-muted-foreground">
            Ready to eat?
          </p>
          <Button
            onClick={onStart}
            className="h-12 w-full max-w-xs rounded-xl text-base font-semibold gap-2 group"
          >
            Start ordering
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
          </Button>
        </div>
      </section>
    </div>
  )
}
