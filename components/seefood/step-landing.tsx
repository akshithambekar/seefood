"use client"

import { useState } from "react"
import Image from "next/image"
import { ArrowRight, Search, BarChart3, ShoppingCart, CheckCircle, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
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

const floatingFoods = [
  { src: "/images/emoji-pizza.png",   alt: "Pizza",   top: "6%",  left: "50%", size: 72,  bounceY: "-10px", duration: "3.4s", delay: "0s",   rotate: "-12deg" },
  { src: "/images/emoji-sushi.png",   alt: "Sushi",   top: "18%", left: "74%", size: 64,  bounceY: "-7px",  duration: "3.8s", delay: "0.6s", rotate: "8deg" },
  { src: "/images/emoji-chinese.png", alt: "Chinese", top: "46%", left: "82%", size: 68,  bounceY: "-6px",  duration: "4.0s", delay: "0.3s", rotate: "-10deg" },
  { src: "/images/emoji-soup.png",    alt: "Soup",    top: "74%", left: "74%", size: 56,  bounceY: "-11px", duration: "3.0s", delay: "1.5s", rotate: "-6deg" },
  { src: "/images/emoji-mexican.png", alt: "Mexican", top: "88%", left: "50%", size: 66,  bounceY: "-7px",  duration: "3.5s", delay: "0.4s", rotate: "10deg" },
  { src: "/images/emoji-healthy.png", alt: "Healthy", top: "74%", left: "26%", size: 58,  bounceY: "-9px",  duration: "3.9s", delay: "1.0s", rotate: "-8deg" },
  { src: "/images/emoji-indian.png",  alt: "Indian",  top: "46%", left: "18%", size: 64,  bounceY: "-8px",  duration: "3.6s", delay: "0.9s", rotate: "14deg" },
  { src: "/images/emoji-thai.png",    alt: "Thai",    top: "18%", left: "26%", size: 60,  bounceY: "-9px",  duration: "3.2s", delay: "1.2s", rotate: "6deg" },
]

export function StepLanding({ onStart }: StepLandingProps) {
  const [email, setEmail] = useState("")
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle")
  const [errorMsg, setErrorMsg] = useState("")

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim()) return
    setStatus("loading")
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error((data as { error?: string }).error ?? "Something went wrong")
      }
      setStatus("success")
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Something went wrong")
      setStatus("error")
    }
  }

  return (
    <div className="flex flex-col items-center select-none">
      {/* ── Hero ── */}
      <section className="relative w-full min-h-[85dvh] flex items-center justify-center overflow-hidden">
        {floatingFoods.map((food) => (
          <div
            key={food.alt}
            className="pointer-events-none absolute animate-gentle-bounce hidden sm:block"
            style={{
              top: food.top,
              left: food.left,
              translate: "-50% -50%",
              "--bounce-y": food.bounceY,
              "--bounce-duration": food.duration,
              "--bounce-delay": food.delay,
            } as React.CSSProperties}
          >
            <Image
              src={food.src}
              alt={food.alt}
              width={food.size}
              height={food.size}
              className="opacity-80"
              style={{ transform: `rotate(${food.rotate})` }}
              draggable={false}
            />
          </div>
        ))}

        <div className="relative z-10 flex flex-col items-center gap-4 px-6 text-center max-w-lg mx-auto">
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

          <div className="mt-8 flex w-full max-w-sm flex-col items-center gap-3">
            {status === "success" ? (
              <div className="flex items-center gap-2 text-sm font-medium text-foreground animate-in fade-in-0 zoom-in-95 duration-300">
                <CheckCircle className="size-5 text-green-600" />
                You&apos;re on the list! We&apos;ll be in touch.
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="flex w-full gap-2">
                <Input
                  type="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    if (status === "error") setStatus("idle")
                  }}
                  required
                  className="h-12 flex-1 rounded-xl text-base"
                />
                <Button
                  type="submit"
                  disabled={status === "loading"}
                  className="h-12 rounded-xl px-6 text-base font-semibold gap-2"
                >
                  {status === "loading" ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <>
                      Join waitlist
                      <ArrowRight className="size-4" />
                    </>
                  )}
                </Button>
              </form>
            )}
            {status === "error" && (
              <p className="text-xs text-destructive">{errorMsg}</p>
            )}
            <p className="text-xs text-muted-foreground/70">
              Be first to try SeeFood when we launch
            </p>
          </div>
        </div>
      </section>

      {/* ── Hero image ── */}
      <section className="w-full">
        <div className="mx-auto max-w-2xl px-6 py-8">
          <Image
            src="/images/hero-hand-menu.png"
            alt="Browsing food on your phone"
            width={800}
            height={500}
            className="w-full h-auto rounded-2xl"
            draggable={false}
          />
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
            Coming soon
          </p>
          <p className="text-sm text-muted-foreground text-center text-balance">
            Join the waitlist above to be first in line when we launch.
          </p>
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
