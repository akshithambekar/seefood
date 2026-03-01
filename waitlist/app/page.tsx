'use client'

import { useState, useRef } from 'react'

const FEATURES = [
  { icon: '🚀', label: 'Works with DoorDash, UberEats & Grubhub' },
  { icon: '🔒', label: 'Payment cards stored with AES-256 encryption' },
  { icon: '🤖', label: 'AI finds the best deal for your exact craving' },
  { icon: '⚡', label: 'Fully hands-free — from search to delivery' },
]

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
    <main style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', background: '#080808' }}>
      {/* Ambient glow */}
      <div
        aria-hidden
        style={{
          position: 'fixed',
          top: 0,
          left: '50%',
          transform: 'translateX(-50%)',
          width: '800px',
          height: '480px',
          background: 'radial-gradient(ellipse at top, rgba(249,115,22,0.11) 0%, transparent 70%)',
          pointerEvents: 'none',
          zIndex: 0,
        }}
      />

      {/* Nav */}
      <header
        style={{
          position: 'relative',
          zIndex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '20px 24px',
          maxWidth: '720px',
          margin: '0 auto',
          width: '100%',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ fontSize: '22px', lineHeight: 1 }}>🍔</span>
          <span
            style={{
              fontFamily: 'var(--font-serif), Georgia, serif',
              fontSize: '18px',
              color: '#f5f5f5',
              letterSpacing: '-0.01em',
            }}
          >
            SeeFood
          </span>
        </div>
        <span
          style={{
            fontSize: '12px',
            color: '#52525b',
            background: '#111111',
            border: '1px solid #27272a',
            borderRadius: '999px',
            padding: '4px 12px',
          }}
        >
          Early access
        </span>
      </header>

      {/* Hero */}
      <section
        style={{
          position: 'relative',
          zIndex: 1,
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '48px 24px 64px',
          textAlign: 'center',
          maxWidth: '600px',
          margin: '0 auto',
          width: '100%',
        }}
      >
        {/* Live badge */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
            background: 'rgba(249,115,22,0.08)',
            border: '1px solid rgba(249,115,22,0.2)',
            borderRadius: '999px',
            padding: '5px 14px',
            marginBottom: '32px',
          }}
        >
          <span
            style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              background: '#f97316',
              display: 'inline-block',
              boxShadow: '0 0 6px rgba(249,115,22,0.7)',
            }}
          />
          <span
            style={{
              fontSize: '11px',
              color: '#f97316',
              fontWeight: 600,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
            }}
          >
            Waitlist open
          </span>
        </div>

        {/* Headline */}
        <h1
          style={{
            fontFamily: 'var(--font-serif), Georgia, serif',
            fontSize: 'clamp(42px, 8.5vw, 70px)',
            lineHeight: 1.04,
            letterSpacing: '-0.035em',
            color: '#f5f5f5',
            margin: '0 0 20px',
          }}
        >
          Order food
          <br />
          <em style={{ fontStyle: 'italic', color: '#f97316' }}>hands-free.</em>
        </h1>

        <p
          style={{
            fontSize: 'clamp(15px, 2.5vw, 17px)',
            color: '#a1a1aa',
            lineHeight: 1.65,
            margin: '0 0 40px',
            maxWidth: '420px',
          }}
        >
          SeeFood&apos;s AI agent finds your meal, places the order, and pays — so you never have to open another app.
        </p>

        {/* Form or success */}
        {status === 'success' ? (
          <SuccessCard position={position} />
        ) : (
          <form onSubmit={handleSubmit} style={{ width: '100%', maxWidth: '440px' }}>
            <div
              style={{
                display: 'flex',
                gap: '8px',
                background: '#111111',
                border: `1px solid ${status === 'error' ? '#ef4444' : '#27272a'}`,
                borderRadius: '12px',
                padding: '4px 4px 4px 16px',
                marginBottom: '8px',
                transition: 'border-color 0.2s',
              }}
            >
              <input
                ref={inputRef}
                type="email"
                required
                autoComplete="email"
                placeholder="your@email.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  if (status === 'error') setStatus('idle')
                }}
                style={{
                  flex: 1,
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: '#f5f5f5',
                  fontSize: '15px',
                  fontFamily: 'var(--font-geist), system-ui, sans-serif',
                  minWidth: 0,
                }}
              />
              <button
                type="submit"
                disabled={status === 'loading'}
                style={{
                  background: status === 'loading' ? '#c2672b' : '#f97316',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '10px 20px',
                  fontSize: '14px',
                  fontWeight: 600,
                  cursor: status === 'loading' ? 'not-allowed' : 'pointer',
                  whiteSpace: 'nowrap',
                  fontFamily: 'var(--font-geist), system-ui, sans-serif',
                  flexShrink: 0,
                }}
              >
                {status === 'loading' ? 'Joining…' : 'Join waitlist →'}
              </button>
            </div>

            {status === 'error' ? (
              <p style={{ fontSize: '13px', color: '#f87171', margin: '0 0 4px', textAlign: 'left' }}>
                {errorMsg}
              </p>
            ) : (
              <p style={{ fontSize: '12px', color: '#3f3f46', margin: 0, textAlign: 'left' }}>
                No spam. Unsubscribe anytime.
              </p>
            )}
          </form>
        )}

        {/* Features */}
        <ul
          style={{
            listStyle: 'none',
            margin: '48px 0 0',
            padding: 0,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '10px',
            width: '100%',
            maxWidth: '440px',
          }}
        >
          {FEATURES.map((f) => (
            <li
              key={f.label}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px',
                padding: '12px 14px',
                background: '#0f0f0f',
                border: '1px solid #1a1a1a',
                borderRadius: '10px',
                textAlign: 'left',
              }}
            >
              <span style={{ fontSize: '16px', lineHeight: 1.4, flexShrink: 0 }}>{f.icon}</span>
              <span style={{ fontSize: '12px', color: '#71717a', lineHeight: 1.5 }}>{f.label}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Footer */}
      <footer
        style={{
          position: 'relative',
          zIndex: 1,
          textAlign: 'center',
          padding: '20px 24px',
          borderTop: '1px solid #111111',
          color: '#3f3f46',
          fontSize: '12px',
        }}
      >
        © {new Date().getFullYear()} SeeFood — AI-Powered Food Ordering
      </footer>
    </main>
  )
}

function SuccessCard({ position }: { position: number | null }) {
  return (
    <div
      style={{
        width: '100%',
        maxWidth: '440px',
        background: 'rgba(34,197,94,0.06)',
        border: '1px solid rgba(34,197,94,0.18)',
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
          color: '#f5f5f5',
          margin: '0 0 8px',
          letterSpacing: '-0.01em',
        }}
      >
        You&apos;re on the list.
      </p>
      {position !== null && (
        <p style={{ fontSize: '13px', color: '#71717a', margin: '0 0 4px' }}>
          You&apos;re{' '}
          <strong style={{ color: '#22c55e' }}>#{position}</strong> in line.
        </p>
      )}
      <p style={{ fontSize: '13px', color: '#52525b', margin: 0 }}>
        We&apos;ll email you when it&apos;s your turn.
      </p>
    </div>
  )
}
