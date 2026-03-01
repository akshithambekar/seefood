'use client'

import { useState, useRef } from 'react'
import Image from 'next/image'

// ── Design tokens matching main app ──────────────────────────────────────────
const C = {
  bg: '#f9faf8',
  fg: '#1a1a1a',
  muted: '#737373',
  mutedFaint: '#a3a3a3',
  border: '#e4e8e1',
  secondary: '#f1f2ef',
  primary: '#1a1a1a',
  primaryFg: '#f9f9f9',
  radius: '0.625rem',
}

// ── Floating food emojis (matches step-landing.tsx positions) ─────────────────
const floatingFoods = [
  { src: '/images/emoji-pizza.png',   alt: 'Pizza',   top: '6%',  left: '50%', size: 72,  bounceY: '-10px', duration: '3.4s', delay: '0s',   rotate: '-12deg' },
  { src: '/images/emoji-sushi.png',   alt: 'Sushi',   top: '18%', left: '74%', size: 64,  bounceY: '-7px',  duration: '3.8s', delay: '0.6s', rotate: '8deg' },
  { src: '/images/emoji-chinese.png', alt: 'Chinese', top: '46%', left: '82%', size: 68,  bounceY: '-6px',  duration: '4.0s', delay: '0.3s', rotate: '-10deg' },
  { src: '/images/emoji-soup.png',    alt: 'Soup',    top: '74%', left: '74%', size: 56,  bounceY: '-11px', duration: '3.0s', delay: '1.5s', rotate: '-6deg' },
  { src: '/images/emoji-mexican.png', alt: 'Mexican', top: '88%', left: '50%', size: 66,  bounceY: '-7px',  duration: '3.5s', delay: '0.4s', rotate: '10deg' },
  { src: '/images/emoji-healthy.png', alt: 'Healthy', top: '74%', left: '26%', size: 58,  bounceY: '-9px',  duration: '3.9s', delay: '1.0s', rotate: '-8deg' },
  { src: '/images/emoji-indian.png',  alt: 'Indian',  top: '46%', left: '18%', size: 64,  bounceY: '-8px',  duration: '3.6s', delay: '0.9s', rotate: '14deg' },
  { src: '/images/emoji-thai.png',    alt: 'Thai',    top: '18%', left: '26%', size: 60,  bounceY: '-9px',  duration: '3.2s', delay: '1.2s', rotate: '6deg' },
]

const HOW_IT_WORKS = [
  {
    num: '1',
    Icon: SearchIcon,
    title: 'Search',
    description:
      'Tell us what you want. We search DoorDash, Uber Eats, and Grubhub simultaneously.',
  },
  {
    num: '2',
    Icon: BarChartIcon,
    title: 'Compare',
    description:
      'AI ranks every result by price, speed, and rating with weighted scoring you control.',
  },
  {
    num: '3',
    Icon: CartIcon,
    title: 'Order',
    description:
      'Pick your dish. Your agent opens the site, adds to cart, pays, and confirms\u2009\u2014\u2009hands-free.',
  },
]

const PLATFORMS = ['DoorDash', 'Uber\u00a0Eats', 'Grubhub']

// ── Main page ─────────────────────────────────────────────────────────────────
export default function WaitlistPage() {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [position, setPosition] = useState<number | null>(null)
  const [errorMsg, setErrorMsg] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (status === 'loading' || status === 'success') return

    setStatus('loading')
    setErrorMsg('')

    try {
      const res = await fetch('/api/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const data = await res.json()

      if (!res.ok) {
        setErrorMsg(data.error ?? 'Something went wrong.')
        setStatus('error')
        inputRef.current?.focus()
        return
      }

      setPosition(data.position)
      setStatus('success')
    } catch {
      setErrorMsg('Network error. Please try again.')
      setStatus('error')
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', userSelect: 'none' }}>

      {/* ── Hero ── */}
      <section
        style={{
          position: 'relative',
          width: '100%',
          minHeight: '85dvh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        {/* Floating food emojis — hidden on mobile, shown sm+ */}
        <style>{`@media (min-width: 640px) { .food-emoji { display: block !important; } }`}</style>
        {floatingFoods.map((food) => (
          <div
            key={food.alt}
            className="food-emoji animate-gentle-bounce"
            aria-hidden="true"
            style={{
              pointerEvents: 'none',
              position: 'absolute',
              display: 'none',
              top: food.top,
              left: food.left,
              translate: '-50% -50%',
              '--bounce-y': food.bounceY,
              '--bounce-duration': food.duration,
              '--bounce-delay': food.delay,
            } as React.CSSProperties}
          >
            <Image
              src={food.src}
              alt=""
              width={food.size}
              height={food.size}
              style={{ opacity: 0.8, transform: `rotate(${food.rotate})`, display: 'block' }}
              draggable={false}
            />
          </div>
        ))}

        {/* Hero content */}
        <div
          style={{
            position: 'relative',
            zIndex: 10,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '16px',
            padding: '0 24px',
            textAlign: 'center',
            maxWidth: '512px',
            margin: '0 auto',
          }}
        >
          <h1
            style={{
              fontFamily: 'var(--font-serif), Georgia, serif',
              fontSize: 'clamp(64px, 14vw, 96px)',
              lineHeight: 1,
              letterSpacing: '-0.03em',
              color: C.fg,
              margin: 0,
            }}
          >
            SeeFood
          </h1>
          <p
            style={{
              fontFamily: 'var(--font-serif), Georgia, serif',
              fontStyle: 'italic',
              fontSize: '24px',
              color: C.muted,
              margin: 0,
            }}
          >
            See food, eat food
          </p>
          <p
            style={{
              marginTop: '8px',
              maxWidth: '360px',
              fontSize: '16px',
              lineHeight: 1.65,
              color: C.muted,
              margin: '8px 0 0',
            }}
          >
            Tell us what you&apos;re craving. Your AI agent searches every delivery
            platform, finds the best match, and places the order for&nbsp;you.
          </p>

          {/* Waitlist form / success */}
          <div style={{ marginTop: '32px', width: '100%', maxWidth: '320px' }}>
            {status === 'success' ? (
              <SuccessCard position={position} />
            ) : (
              <WaitlistForm
                email={email}
                status={status}
                errorMsg={errorMsg}
                inputRef={inputRef}
                onEmailChange={(v) => {
                  setEmail(v)
                  if (status === 'error') setStatus('idle')
                }}
                onSubmit={handleSubmit}
              />
            )}
          </div>
        </div>
      </section>

      {/* ── Hero image ── */}
      <section style={{ width: '100%' }}>
        <div style={{ margin: '0 auto', maxWidth: '672px', padding: '32px 24px' }}>
          <Image
            src="/images/hero-hand-menu.png"
            alt="Browsing food on your phone"
            width={800}
            height={500}
            style={{ width: '100%', height: 'auto', borderRadius: '16px', display: 'block' }}
            draggable={false}
          />
        </div>
      </section>

      {/* ── Separator ── */}
      <div style={{ width: '100%', height: '1px', background: C.border }} />

      {/* ── How it works ── */}
      <section style={{ width: '100%', background: C.secondary }}>
        <div
          style={{
            margin: '0 auto',
            maxWidth: '512px',
            padding: '64px 24px',
            display: 'flex',
            flexDirection: 'column',
            gap: '32px',
          }}
        >
          <div style={{ textAlign: 'center' }}>
            <p
              style={{
                fontSize: '11px',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.1em',
                color: C.muted,
                margin: 0,
              }}
            >
              How it works
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {HOW_IT_WORKS.map((step) => (
              <div
                key={step.title}
                style={{
                  background: C.bg,
                  border: `1px solid ${C.border}`,
                  borderRadius: C.radius,
                  padding: '20px',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '16px',
                }}
              >
                <div
                  style={{
                    width: '40px',
                    height: '40px',
                    flexShrink: 0,
                    borderRadius: '8px',
                    background: C.primary,
                    color: C.primaryFg,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '13px',
                    fontWeight: 700,
                  }}
                >
                  {step.num}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <step.Icon />
                    <span style={{ fontSize: '14px', fontWeight: 600, color: C.fg }}>
                      {step.title}
                    </span>
                  </div>
                  <p style={{ fontSize: '14px', lineHeight: 1.65, color: C.muted, margin: 0 }}>
                    {step.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Separator ── */}
      <div style={{ width: '100%', height: '1px', background: C.border }} />

      {/* ── Platforms ── */}
      <section style={{ width: '100%' }}>
        <div
          style={{
            margin: '0 auto',
            maxWidth: '512px',
            padding: '56px 24px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '24px',
          }}
        >
          <p
            style={{
              fontSize: '11px',
              fontWeight: 500,
              textTransform: 'uppercase',
              letterSpacing: '0.1em',
              color: C.muted,
              margin: 0,
            }}
          >
            Live results from 3 platforms
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: '32px' }}>
            {PLATFORMS.map((name) => (
              <span
                key={name}
                style={{
                  fontSize: '18px',
                  fontWeight: 600,
                  letterSpacing: '-0.02em',
                  color: `${C.fg}99`,
                }}
              >
                {name}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ── Separator ── */}
      <div style={{ width: '100%', height: '1px', background: C.border }} />

      {/* ── Bottom CTA ── */}
      <section style={{ width: '100%', background: C.secondary }}>
        <div
          style={{
            margin: '0 auto',
            maxWidth: '512px',
            padding: '56px 24px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '16px',
          }}
        >
          <p
            style={{
              fontFamily: 'var(--font-serif), Georgia, serif',
              fontStyle: 'italic',
              fontSize: '18px',
              color: C.muted,
              margin: 0,
            }}
          >
            Ready to eat?
          </p>
          <div style={{ width: '100%', maxWidth: '320px' }}>
            {status === 'success' ? (
              <SuccessCard position={position} />
            ) : (
              <WaitlistForm
                email={email}
                status={status}
                errorMsg={errorMsg}
                inputRef={inputRef}
                onEmailChange={(v) => {
                  setEmail(v)
                  if (status === 'error') setStatus('idle')
                }}
                onSubmit={handleSubmit}
              />
            )}
          </div>
        </div>
      </section>

      {/* ── Separator ── */}
      <div style={{ width: '100%', height: '1px', background: C.border }} />

      {/* ── Footer ── */}
      <footer style={{ width: '100%' }}>
        <div
          style={{
            margin: '0 auto',
            maxWidth: '512px',
            padding: '32px 24px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '16px',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              width: '100%',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Image
                src="/images/logo-hotdog.png"
                alt=""
                width={20}
                height={20}
                style={{ opacity: 0.6 }}
                draggable={false}
              />
              <span style={{ fontSize: '12px', color: C.muted }}>
                &copy; {new Date().getFullYear()} SeeFood
              </span>
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '16px',
                fontSize: '12px',
                color: C.muted,
              }}
            >
              <span>Powered by browser-use</span>
              <span style={{ width: '1px', height: '12px', background: C.border }} />
              <span>Privacy</span>
              <span style={{ width: '1px', height: '12px', background: C.border }} />
              <span>Terms</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}

// ── Waitlist form component ───────────────────────────────────────────────────
function WaitlistForm({
  email,
  status,
  errorMsg,
  inputRef,
  onEmailChange,
  onSubmit,
}: {
  email: string
  status: 'idle' | 'loading' | 'error'
  errorMsg: string
  inputRef: React.RefObject<HTMLInputElement | null>
  onEmailChange: (v: string) => void
  onSubmit: (e: React.FormEvent) => void
}) {
  const C = {
    fg: '#1a1a1a',
    muted: '#737373',
    primary: '#1a1a1a',
    primaryFg: '#f9f9f9',
    border: '#e4e8e1',
    bg: '#f9faf8',
  }

  return (
    <form onSubmit={onSubmit} style={{ width: '100%' }}>
      <div
        style={{
          display: 'flex',
          height: '48px',
          width: '100%',
          borderRadius: '12px',
          border: `1px solid ${status === 'error' ? '#ef4444' : C.border}`,
          overflow: 'hidden',
          background: C.bg,
          transition: 'border-color 0.15s',
        }}
      >
        <input
          ref={inputRef}
          type="email"
          required
          autoComplete="email"
          placeholder="your@email.com"
          value={email}
          onChange={(e) => onEmailChange(e.target.value)}
          style={{
            flex: 1,
            background: 'transparent',
            border: 'none',
            outline: 'none',
            padding: '0 16px',
            fontSize: '15px',
            color: C.fg,
            fontFamily: 'var(--font-geist), system-ui, sans-serif',
            minWidth: 0,
          }}
        />
        <button
          type="submit"
          disabled={status === 'loading'}
          style={{
            background: C.primary,
            color: C.primaryFg,
            border: 'none',
            padding: '0 20px',
            fontSize: '14px',
            fontWeight: 600,
            cursor: status === 'loading' ? 'not-allowed' : 'pointer',
            whiteSpace: 'nowrap',
            fontFamily: 'var(--font-geist), system-ui, sans-serif',
            opacity: status === 'loading' ? 0.7 : 1,
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            flexShrink: 0,
          }}
        >
          {status === 'loading' ? 'Joining…' : (
            <>Join waitlist <span style={{ fontSize: '16px', lineHeight: 1 }}>→</span></>
          )}
        </button>
      </div>

      {status === 'error' ? (
        <p style={{ fontSize: '13px', color: '#ef4444', margin: '6px 0 0', textAlign: 'left' }}>
          {errorMsg}
        </p>
      ) : (
        <p style={{ fontSize: '12px', color: '#a3a3a3', margin: '6px 0 0', textAlign: 'left' }}>
          No signup required to browse · No spam
        </p>
      )}
    </form>
  )
}

// ── Success card ─────────────────────────────────────────────────────────────
function SuccessCard({ position }: { position: number | null }) {
  return (
    <div
      style={{
        width: '100%',
        background: 'rgba(34,197,94,0.06)',
        border: '1px solid rgba(34,197,94,0.2)',
        borderRadius: '14px',
        padding: '28px 24px',
        textAlign: 'center',
      }}
    >
      <div
        style={{
          width: '44px',
          height: '44px',
          borderRadius: '50%',
          background: 'rgba(34,197,94,0.12)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 16px',
          fontSize: '20px',
          color: '#22c55e',
        }}
      >
        ✓
      </div>
      <p
        style={{
          fontFamily: 'var(--font-serif), Georgia, serif',
          fontSize: '21px',
          color: '#1a1a1a',
          margin: '0 0 8px',
          letterSpacing: '-0.01em',
        }}
      >
        You&apos;re on the list.
      </p>
      {position !== null && (
        <p style={{ fontSize: '13px', color: '#737373', margin: '0 0 4px' }}>
          You&apos;re{' '}
          <strong style={{ color: '#22c55e' }}>#{position}</strong> in line.
        </p>
      )}
      <p style={{ fontSize: '13px', color: '#a3a3a3', margin: 0 }}>
        We&apos;ll email you when it&apos;s your turn.
      </p>
    </div>
  )
}

// ── Inline SVG icons (match lucide-react sizes) ───────────────────────────────
function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1a1a1a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  )
}

function BarChartIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1a1a1a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="20" x2="18" y2="10" />
      <line x1="12" y1="20" x2="12" y2="4" />
      <line x1="6" y1="20" x2="6" y2="14" />
    </svg>
  )
}

function CartIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1a1a1a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="9" cy="21" r="1" />
      <circle cx="20" cy="21" r="1" />
      <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
    </svg>
  )
}
