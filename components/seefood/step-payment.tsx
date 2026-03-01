"use client"

import { useState, useEffect, useCallback } from "react"
import { CreditCard, CheckCircle, AlertTriangle, Eye, EyeOff, Loader2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { FoodItem } from "@/lib/mock-data"

interface StepPaymentProps {
  item: FoodItem
  tierIndex: number
  location: string
  onNext: () => void
  onBack: () => void
}

interface SavedCard {
  hasCard: boolean
  last4?: string
  label?: string
}

interface AuthStatus {
  platform: string
  loggedIn: boolean
}

type FormData = {
  card_number: string
  expiry: string
  cvv: string
  cardholder_name: string
  billing_zip: string
}

const PLATFORM_NAMES: Record<string, string> = {
  doordash: "DoorDash",
  ubereats:  "Uber Eats",
  grubhub:   "Grubhub",
}

export function StepPayment({ item, tierIndex, location, onNext, onBack }: StepPaymentProps) {
  const [savedCard, setSavedCard] = useState<SavedCard | null>(null)
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [showCvv, setShowCvv] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [checkingAuth, setCheckingAuth] = useState(false)
  const [userConfirmedLogin, setUserConfirmedLogin] = useState(false)

  const [form, setForm] = useState<FormData>({
    card_number: "",
    expiry: "",
    cvv: "",
    cardholder_name: "",
    billing_zip: "",
  })

  const platformName = PLATFORM_NAMES[item.platform] ?? item.platform

  const checkAuth = useCallback(async () => {
    setCheckingAuth(true)
    try {
      const res = await fetch(`/api/auth/status?platform=${item.platform}`)
      const data = await res.json() as AuthStatus
      setAuthStatus(data)
    } catch {
      setAuthStatus({ platform: item.platform, loggedIn: false })
    } finally {
      setCheckingAuth(false)
    }
  }, [item.platform])

  // Load card status and auth status on mount
  useEffect(() => {
    async function init() {
      setLoading(true)
      const [cardRes, authRes] = await Promise.allSettled([
        fetch("/api/card").then((r) => r.json()) as Promise<SavedCard>,
        fetch(`/api/auth/status?platform=${item.platform}`).then((r) => r.json()) as Promise<AuthStatus>,
      ])

      if (cardRes.status === "fulfilled") {
        setSavedCard(cardRes.value)
        if (!cardRes.value.hasCard) setShowForm(true)
      } else {
        setSavedCard({ hasCard: false })
        setShowForm(true)
      }

      if (authRes.status === "fulfilled") {
        setAuthStatus(authRes.value)
      } else {
        setAuthStatus({ platform: item.platform, loggedIn: false })
      }

      setLoading(false)
    }
    void init()
  }, [item.platform])

  // Save pending order to localStorage
  useEffect(() => {
    if (!item) return
    try {
      localStorage.setItem(
        "seefood_pending_order",
        JSON.stringify({ item, tierIndex, location }),
      )
    } catch {
      // ignore storage errors
    }
  }, [item, tierIndex, location])

  function formatCardNumber(raw: string) {
    const digits = raw.replace(/\D/g, "").slice(0, 16)
    return digits.replace(/(.{4})/g, "$1 ").trim()
  }

  function formatExpiry(raw: string) {
    const digits = raw.replace(/\D/g, "").slice(0, 4)
    if (digits.length > 2) return `${digits.slice(0, 2)}/${digits.slice(2)}`
    return digits
  }

  function handleFormChange(field: keyof FormData, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  async function handleSaveCard(e: React.FormEvent) {
    e.preventDefault()
    setFormError(null)

    const digits = form.card_number.replace(/\s/g, "")
    if (digits.length < 13) {
      setFormError("Please enter a valid card number.")
      return
    }

    const expiryParts = form.expiry.split("/")
    if (expiryParts.length !== 2) {
      setFormError("Please enter expiry as MM/YY.")
      return
    }

    const expMonth = parseInt(expiryParts[0], 10)
    const expYearShort = parseInt(expiryParts[1], 10)
    const expYear = expYearShort < 100 ? 2000 + expYearShort : expYearShort

    if (!expMonth || expMonth < 1 || expMonth > 12) {
      setFormError("Invalid expiry month.")
      return
    }

    setSaving(true)
    try {
      const res = await fetch("/api/card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          card_number: digits,
          cvv: form.cvv,
          exp_month: expMonth,
          exp_year: expYear,
          cardholder_name: form.cardholder_name,
          billing_zip: form.billing_zip,
        }),
      })
      const data = await res.json() as { success: boolean; last4?: string; error?: string }
      if (!data.success) {
        setFormError(data.error ?? "Failed to save card.")
        return
      }
      setSavedCard({ hasCard: true, last4: data.last4, label: `Card ${data.last4}` })
      setShowForm(false)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Network error")
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteCard() {
    if (!savedCard?.last4) return
    await fetch("/api/card", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ last4: savedCard.last4 }),
    })
    setSavedCard({ hasCard: false })
    setShowForm(true)
    setForm({ card_number: "", expiry: "", cvv: "", cardholder_name: "", billing_zip: "" })
  }

  async function handleConfirmLogin() {
    setUserConfirmedLogin(false)
    await checkAuth()
    setUserConfirmedLogin(true)
  }

  const cardReady = savedCard?.hasCard && !showForm
  const authReady = authStatus?.loggedIn || userConfirmedLogin
  const canContinue = cardReady && authReady

  if (loading) {
    return (
      <div className="flex flex-col items-center gap-4 py-16">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Loading payment info…</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 py-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight">Payment</h1>
        <p className="text-sm text-muted-foreground">
          Your card is stored locally and encrypted — never sent to our servers.
        </p>
      </div>

      {/* Saved card summary or change link */}
      {savedCard?.hasCard && !showForm && (
        <div className="rounded-xl border border-border bg-card p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-lg bg-foreground/5">
              <CreditCard className="size-4 text-foreground" />
            </div>
            <div>
              <p className="text-sm font-medium">{savedCard.label ?? `Card •••• ${savedCard.last4}`}</p>
              <p className="text-xs text-muted-foreground">•••• •••• •••• {savedCard.last4}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowForm(true)}
              className="text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              Change
            </button>
            <button onClick={handleDeleteCard} className="text-muted-foreground hover:text-destructive transition-colors">
              <X className="size-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Card input form */}
      {showForm && (
        <form onSubmit={handleSaveCard} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground">Card number</label>
            <input
              type="text"
              inputMode="numeric"
              placeholder="1234 5678 9012 3456"
              value={form.card_number}
              onChange={(e) => handleFormChange("card_number", formatCardNumber(e.target.value))}
              required
              className="rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-foreground transition-colors"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground">Expiry (MM/YY)</label>
              <input
                type="text"
                inputMode="numeric"
                placeholder="MM/YY"
                value={form.expiry}
                onChange={(e) => handleFormChange("expiry", formatExpiry(e.target.value))}
                required
                className="rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-foreground transition-colors"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground">CVV</label>
              <div className="relative">
                <input
                  type={showCvv ? "text" : "password"}
                  inputMode="numeric"
                  placeholder="123"
                  value={form.cvv}
                  onChange={(e) => handleFormChange("cvv", e.target.value.replace(/\D/g, "").slice(0, 4))}
                  required
                  className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-foreground transition-colors pr-9"
                />
                <button
                  type="button"
                  onClick={() => setShowCvv((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showCvv ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground">Cardholder name</label>
            <input
              type="text"
              placeholder="Jane Smith"
              value={form.cardholder_name}
              onChange={(e) => handleFormChange("cardholder_name", e.target.value)}
              required
              className="rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-foreground transition-colors"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground">Billing ZIP</label>
            <input
              type="text"
              inputMode="numeric"
              placeholder="10001"
              value={form.billing_zip}
              onChange={(e) => handleFormChange("billing_zip", e.target.value.replace(/\D/g, "").slice(0, 10))}
              required
              className="rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-foreground transition-colors"
            />
          </div>

          {formError && (
            <p className="text-xs text-destructive">{formError}</p>
          )}

          <div className="flex gap-2">
            {savedCard?.hasCard && (
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </Button>
            )}
            <Button type="submit" disabled={saving} className="flex-1">
              {saving ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="size-3.5 animate-spin" />
                  Saving…
                </span>
              ) : (
                "Save card"
              )}
            </Button>
          </div>
        </form>
      )}

      {/* Platform auth status */}
      <div className="flex flex-col gap-3">
        {authStatus?.loggedIn ? (
          <div className="flex items-center gap-2.5 rounded-xl border border-green-500/30 bg-green-500/5 px-4 py-3">
            <CheckCircle className="size-4 shrink-0 text-green-600" />
            <p className="text-sm text-green-700 dark:text-green-400">
              Logged into {platformName} ✓
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3 rounded-xl border border-amber-500/40 bg-amber-500/5 p-4">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="size-4 shrink-0 text-amber-600 mt-0.5" />
              <div className="flex flex-col gap-1">
                <p className="text-sm font-medium text-amber-800 dark:text-amber-400">
                  Agent needs {platformName} login
                </p>
                <p className="text-xs text-amber-700 dark:text-amber-500">
                  Run this command to authenticate your agent:
                </p>
                <code className="mt-1 block rounded-md bg-amber-500/10 px-2.5 py-1.5 text-xs font-mono text-amber-900 dark:text-amber-300 break-all">
                  python agents/auth/setup_auth.py --platforms {item.platform}
                </code>
                <p className="mt-1 text-xs text-amber-700 dark:text-amber-500">
                  After running it, click below to verify.
                </p>
              </div>
            </div>

            <Button
              variant="outline"
              size="sm"
              disabled={checkingAuth}
              onClick={handleConfirmLogin}
              className="w-fit border-amber-500/40 text-amber-800 dark:text-amber-400 hover:bg-amber-500/10"
            >
              {checkingAuth ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="size-3 animate-spin" />
                  Checking…
                </span>
              ) : (
                "I&apos;m now logged in"
              )}
            </Button>

            {userConfirmedLogin && !authStatus?.loggedIn && (
              <p className="text-xs text-amber-700 dark:text-amber-500">
                Still not detected — you can continue anyway if you&apos;re sure you&apos;re logged in.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Navigation */}
      <div className="flex gap-3 pt-2">
        <Button variant="outline" onClick={onBack} className="flex-1">
          Back
        </Button>
        <Button
          disabled={!canContinue}
          onClick={onNext}
          className="flex-1"
        >
          Continue to checkout
        </Button>
      </div>

      {!canContinue && (
        <p className="text-center text-xs text-muted-foreground -mt-2">
          {!cardReady
            ? "Add a payment card to continue"
            : "Confirm your platform login to continue"}
        </p>
      )}
    </div>
  )
}
