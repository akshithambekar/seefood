"use client"

import { useState, useRef } from "react"
import Image from "next/image"
import { Search, BarChart3, ShoppingCart, ArrowRight, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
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

function WaitlistForm({ compact = false }: { compact?: boolean }) {
  const [email, setEmail] = useState("")
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle")
  const [errorMsg, setErrorMsg] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (status === "loading" || status === "success") return

    setStatus("loading")
    setErrorMsg("")

    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      })
      const data = await res.json()

      if (!res.ok) {
        setErrorMsg(data.error ?? "Something went wrong.")
        setStatus("error")
        inputRef.current?.focus()
        return
      }

      setStatus("success")
    } catch {
      setErrorMsg("Network error. Please try again.")
      setStatus("error")
    }
  }

  if (status === "success") {
    return (
      <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
        <CheckCircle2 className="size-4 shrink-0 text-green-500" />
        <span>
          You&apos;re on the list — we&apos;ll email you when it&apos;s your turn.
        </span>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2 w-full">
      <div className={`flex gap-2 ${compact ? "" : "flex-col sm:flex-row"}`}>
        <Input
          ref={inputRef}
          type="email"
          required
          autoComplete="email"
          placeholder="your@email.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            if (status === "error") setStatus("idle")
          }}
          className={`h-11 ${compact ? "max-w-[220px]" : "w-full"} ${
            status === "error" ? "border-destructive" : ""
          }`}
        />
        <Button
          type="submit"
          disabled={status === "loading"}
          className="h-11 rounded-xl font-semibold gap-2 group shrink-0"
        >
          {status === "loading" ? "Joining…" : "Join waitlist"}
          {status !== "loading" && (
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
          )}
        </Button>
      </div>
      {status === "error" ? (
        <p className="text-xs text-destructive">{errorMsg}</p>
      ) : (
        <p className="text-xs text-muted-foreground/70">No spam. Unsubscribe anytime.</p>
      )}
    </form>
  )
}

export function StepLanding({ onStart: _onStart }: StepLandingProps) {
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

            <div className="mt-6 w-full max-w-xs sm:max-w-sm">
              <WaitlistForm />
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
          <div className="w-full max-w-xs sm:max-w-sm">
            <WaitlistForm compact />
          </div>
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
