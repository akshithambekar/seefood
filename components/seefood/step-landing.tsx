"use client"

import Image from "next/image"
import { ArrowRight, Search, BarChart3, ShoppingCart } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"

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
      <section className="w-full min-h-[85dvh] flex items-center">
        <div className="mx-auto w-full max-w-5xl px-6 py-16 flex flex-col-reverse sm:flex-row items-center gap-10 sm:gap-16">
          {/* Image */}
          <div className="w-full sm:w-1/2 shrink-0">
            <div className="rounded-full border-8 border-background overflow-hidden">
              <Image
                src="/images/hero-hand-menu.png"
                alt="Browsing food on your phone"
                width={800}
                height={500}
                className="w-full h-auto"
                draggable={false}
              />
            </div>
          </div>

          {/* Text */}
          <div className="flex flex-col items-center sm:items-start gap-4 text-center sm:text-left sm:w-1/2">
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

            <div className="mt-6 flex w-full max-w-xs flex-col items-center sm:items-start gap-3">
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
          </div>
        </div>
      </section>

      {/* ── How it works ── */}
      <Separator />
      <section className="w-full bg-secondary/30">
        <div className="mx-auto flex w-full max-w-lg flex-col gap-8 px-6 py-16">
          <div className="flex flex-col items-center gap-1 text-center">
            <h2 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">
              How it works
            </h2>
          </div>

          <div className="flex flex-col gap-5">
            {steps.map((step, i) => (
              <Card key={step.title} className="py-0">
                <CardContent className="flex items-start gap-4 p-5">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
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
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* ── Platforms ── */}
      <Separator />
      <section className="w-full">
        <div className="mx-auto flex w-full max-w-lg flex-col items-center gap-6 px-6 py-14">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
            Live results from 3 platforms
          </p>
          <div className="flex items-center gap-8">
            {platforms.map((name) => (
              <span
                key={name}
                className="text-lg font-semibold tracking-tight text-foreground/60"
              >
                {name}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ── Bottom CTA ── */}
      <Separator />
      <section className="w-full bg-secondary/30">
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

      {/* ── Footer ── */}
      <Separator />
      <footer className="w-full">
        <div className="mx-auto flex w-full max-w-lg flex-col items-center gap-4 px-6 py-8 sm:flex-row sm:justify-between">
          <div className="flex items-center gap-2">
            <Image
              src="/images/logo-hotdog.png"
              alt=""
              width={20}
              height={20}
              className="opacity-60"
              draggable={false}
            />
            <span className="text-xs text-muted-foreground">
              &copy; {new Date().getFullYear()} SeeFood
            </span>
          </div>
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <span>Powered by browser-use</span>
            <Separator orientation="vertical" className="h-3" />
            <span>Privacy</span>
            <Separator orientation="vertical" className="h-3" />
            <span>Terms</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
