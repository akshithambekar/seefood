"use client"

import Image from "next/image"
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

const floatingFoods = [
  { src: "/images/emoji-pizza.png",   alt: "Pizza",   top: "8%",  left: "31%",  size: 72,  bounceY: "-10px", duration: "3.4s", delay: "0s",   rotate: "-12deg" },
  { src: "/images/emoji-sushi.png",   alt: "Sushi",   top: "10%", right: "27%", size: 64,  bounceY: "-7px",  duration: "3.8s", delay: "0.6s", rotate: "8deg" },
  { src: "/images/emoji-thai.png",    alt: "Thai",    top: "34%", left: "30%",  size: 60,  bounceY: "-9px",  duration: "3.2s", delay: "1.2s", rotate: "6deg" },
  { src: "/images/emoji-chinese.png", alt: "Chinese", top: "30%", right: "23%", size: 68,  bounceY: "-6px",  duration: "4.0s", delay: "0.3s", rotate: "-10deg" },
  { src: "/images/emoji-indian.png",  alt: "Indian",  top: "58%", left: "31%",  size: 64,  bounceY: "-8px",  duration: "3.6s", delay: "0.9s", rotate: "14deg" },
  { src: "/images/emoji-soup.png",    alt: "Soup",    top: "56%", right: "25%", size: 56,  bounceY: "-11px", duration: "3.0s", delay: "1.5s", rotate: "-6deg" },
  { src: "/images/emoji-mexican.png", alt: "Mexican", top: "78%", right: "28%", size: 66,  bounceY: "-7px",  duration: "3.5s", delay: "0.4s", rotate: "10deg" },
  { src: "/images/emoji-healthy.png", alt: "Healthy", top: "76%", left: "31%",  size: 58,  bounceY: "-9px",  duration: "3.9s", delay: "1.0s", rotate: "-8deg" },
]

export function StepLanding({ onStart }: StepLandingProps) {
  return (
    <div className="flex flex-col items-center select-none">
      {/* ── Hero ── */}
      <section className="relative w-full min-h-[85dvh] flex items-center justify-center overflow-hidden">
        {/* Floating food emojis */}
        {floatingFoods.map((food) => (
          <div
            key={food.alt}
            className="pointer-events-none absolute animate-gentle-bounce hidden sm:block"
            style={{
              top: food.top,
              left: "left" in food ? food.left : undefined,
              right: "right" in food ? food.right : undefined,
              "--bounce-y": food.bounceY,
              "--bounce-duration": food.duration,
              "--bounce-delay": food.delay,
              transform: `rotate(${food.rotate})`,
            } as React.CSSProperties}
          >
            <Image
              src={food.src}
              alt={food.alt}
              width={food.size}
              height={food.size}
              className="opacity-80"
              draggable={false}
            />
          </div>
        ))}

        <div className="relative z-10 flex flex-col items-center gap-4 px-6 text-center max-w-lg mx-auto">
          <Image
            src="/images/logo-hotdog.png"
            alt="SeeFood logo"
            width={80}
            height={80}
            className="mb-2"
            draggable={false}
            priority
          />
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

          <div className="mt-8 flex w-full max-w-xs flex-col items-center gap-3">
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

      {/* ── Footer ── */}
      <footer className="w-full border-t border-border">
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
            <span className="text-border">|</span>
            <span>Privacy</span>
            <span className="text-border">|</span>
            <span>Terms</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
