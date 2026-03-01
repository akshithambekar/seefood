"use client"

import { useState, useEffect, useCallback } from "react"
import { CreditCard, CheckCircle, AlertTriangle, Eye, EyeOff, Loader2, X, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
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
  workerConnected?: boolean
}

type CardFormData = {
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
  const [showCardForm, setShowCardForm] = useState(false)
  const [showCvv, setShowCvv] = useState(false)
  const [cardError, setCardError] = useState<string | null>(null)
  const [savingCard, setSavingCard] = useState(false)

  // Connect account dialog
  const [showConnectDialog, setShowConnectDialog] = useState(false)
  const [connectEmail, setConnectEmail] = useState("")
  const [connectPassword, setConnectPassword] = useState("")
  const [showConnectPassword, setShowConnectPassword] = useState(false)
  const [connectError, setConnectError] = useState<string | null>(null)
  const [connecting, setConnecting] = useState(false)
  const [disconnecting, setDisconnecting] = useState(false)

  const [cardForm, setCardForm] = useState<CardFormData>({
    card_number: "",
    expiry: "",
    cvv: "",
    cardholder_name: "",
    billing_zip: "",
  })

  const platformName = PLATFORM_NAMES[item.platform] ?? item.platform

  const refreshAuthStatus = useCallback(async () => {
    try {
      const res = await fetch(`/api/auth/status?platform=${item.platform}`)
      const data = (await res.json()) as AuthStatus
      setAuthStatus(data)
    } catch {
      setAuthStatus({ platform: item.platform, loggedIn: false })
    }
  }, [item.platform])

  useEffect(() => {
    async function init() {
      setLoading(true)
      const [cardRes, authRes] = await Promise.allSettled([
        fetch("/api/card").then((r) => r.json()) as Promise<SavedCard>,
        fetch(`/api/auth/status?platform=${item.platform}`).then((r) => r.json()) as Promise<AuthStatus>,
      ])

      if (cardRes.status === "fulfilled") {
        setSavedCard(cardRes.value)
        if (!cardRes.value.hasCard) setShowCardForm(true)
      } else {
        setSavedCard({ hasCard: false })
        setShowCardForm(true)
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

  function handleCardFormChange(field: keyof CardFormData, value: string) {
    setCardForm((prev) => ({ ...prev, [field]: value }))
  }

  async function handleSaveCard(e: React.FormEvent) {
    e.preventDefault()
    setCardError(null)

    const digits = cardForm.card_number.replace(/\s/g, "")
    if (digits.length < 13) {
      setCardError("Please enter a valid card number.")
      return
    }

    const expiryParts = cardForm.expiry.split("/")
    if (expiryParts.length !== 2) {
      setCardError("Please enter expiry as MM/YY.")
      return
    }

    const expMonth = parseInt(expiryParts[0], 10)
    const expYearShort = parseInt(expiryParts[1], 10)
    const expYear = expYearShort < 100 ? 2000 + expYearShort : expYearShort

    if (!expMonth || expMonth < 1 || expMonth > 12) {
      setCardError("Invalid expiry month.")
      return
    }

    setSavingCard(true)
    try {
      const res = await fetch("/api/card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          card_number: digits,
          cvv: cardForm.cvv,
          exp_month: expMonth,
          exp_year: expYear,
          cardholder_name: cardForm.cardholder_name,
          billing_zip: cardForm.billing_zip,
        }),
      })
      const data = (await res.json()) as { success: boolean; last4?: string; error?: string }
      if (!data.success) {
        setCardError(data.error ?? "Failed to save card.")
        return
      }
      setSavedCard({ hasCard: true, last4: data.last4, label: `Card ${data.last4}` })
      setShowCardForm(false)
    } catch (err) {
      setCardError(err instanceof Error ? err.message : "Network error")
    } finally {
      setSavingCard(false)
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
    setShowCardForm(true)
    setCardForm({ card_number: "", expiry: "", cvv: "", cardholder_name: "", billing_zip: "" })
  }

  async function handleConnectAccount(e: React.FormEvent) {
    e.preventDefault()
    setConnectError(null)
    setConnecting(true)
    try {
      const res = await fetch("/api/auth/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platform: item.platform,
          email: connectEmail,
          password: connectPassword,
        }),
      })
      const data = (await res.json()) as { ok?: boolean; error?: string }
      if (!data.ok) {
        setConnectError(data.error ?? "Failed to save credentials.")
        return
      }
      setShowConnectDialog(false)
      setConnectEmail("")
      setConnectPassword("")
      await refreshAuthStatus()
    } catch (err) {
      setConnectError(err instanceof Error ? err.message : "Network error")
    } finally {
      setConnecting(false)
    }
  }

  async function handleDisconnect() {
    setDisconnecting(true)
    try {
      await fetch("/api/auth/connect", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platform: item.platform }),
      })
      await refreshAuthStatus()
    } finally {
      setDisconnecting(false)
    }
  }

  const cardReady = savedCard?.hasCard && !showCardForm
  const authReady = authStatus?.loggedIn ?? false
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
          Your card is encrypted and stored securely in the cloud.
        </p>
      </div>

      {/* Saved card summary */}
      {savedCard?.hasCard && !showCardForm && (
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
              onClick={() => setShowCardForm(true)}
              className="text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              Change
            </button>
            <button
              onClick={handleDeleteCard}
              className="text-muted-foreground hover:text-destructive transition-colors"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Card input form */}
      {showCardForm && (
        <form onSubmit={handleSaveCard} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground">Card number</label>
            <input
              type="text"
              inputMode="numeric"
              placeholder="1234 5678 9012 3456"
              value={cardForm.card_number}
              onChange={(e) => handleCardFormChange("card_number", formatCardNumber(e.target.value))}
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
                value={cardForm.expiry}
                onChange={(e) => handleCardFormChange("expiry", formatExpiry(e.target.value))}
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
                  value={cardForm.cvv}
                  onChange={(e) => handleCardFormChange("cvv", e.target.value.replace(/\D/g, "").slice(0, 4))}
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
              value={cardForm.cardholder_name}
              onChange={(e) => handleCardFormChange("cardholder_name", e.target.value)}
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
              value={cardForm.billing_zip}
              onChange={(e) => handleCardFormChange("billing_zip", e.target.value.replace(/\D/g, "").slice(0, 10))}
              required
              className="rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-foreground transition-colors"
            />
          </div>

          {cardError && <p className="text-xs text-destructive">{cardError}</p>}

          <div className="flex gap-2">
            {savedCard?.hasCard && (
              <Button type="button" variant="outline" className="flex-1" onClick={() => setShowCardForm(false)}>
                Cancel
              </Button>
            )}
            <Button type="submit" disabled={savingCard} className="flex-1">
              {savingCard ? (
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

      {/* Platform account connection */}
      {authReady ? (
        <div className="flex items-center justify-between rounded-xl border border-green-500/30 bg-green-500/5 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle className="size-4 shrink-0 text-green-600" />
            <p className="text-sm text-green-700 dark:text-green-400">
              {platformName} account connected
            </p>
          </div>
          <button
            onClick={handleDisconnect}
            disabled={disconnecting}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive transition-colors"
          >
            {disconnecting
              ? <Loader2 className="size-3 animate-spin" />
              : <Trash2 className="size-3" />}
            <span>Disconnect</span>
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-500/40 bg-amber-500/5 p-4">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="size-4 shrink-0 text-amber-600 mt-0.5" />
            <div className="flex flex-col gap-1">
              <p className="text-sm font-medium text-amber-800 dark:text-amber-400">
                Connect your {platformName} account
              </p>
              <p className="text-xs text-amber-700 dark:text-amber-500">
                Your credentials are encrypted and only used by the ordering agent.
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setConnectError(null)
              setShowConnectDialog(true)
            }}
            className="w-fit border-amber-500/40 text-amber-800 dark:text-amber-400 hover:bg-amber-500/10"
          >
            Connect {platformName}
          </Button>
        </div>
      )}

      {/* Navigation */}
      <div className="flex gap-3 pt-2">
        <Button variant="outline" onClick={onBack} className="flex-1">
          Back
        </Button>
        <Button disabled={!canContinue} onClick={onNext} className="flex-1">
          Continue to checkout
        </Button>
      </div>

      {!canContinue && (
        <p className="text-center text-xs text-muted-foreground -mt-2">
          {!cardReady
            ? "Add a payment card to continue"
            : `Connect your ${platformName} account to continue`}
        </p>
      )}

      {/* Connect account dialog */}
      <Dialog
        open={showConnectDialog}
        onOpenChange={(open) => {
          if (!connecting) setShowConnectDialog(open)
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Connect {platformName}</DialogTitle>
            <DialogDescription>
              Enter your {platformName} login credentials. They are stored encrypted
              and only used by the ordering agent on your behalf.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleConnectAccount} className="flex flex-col gap-3 pt-2">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground">Email</label>
              <input
                type="email"
                placeholder="you@example.com"
                value={connectEmail}
                onChange={(e) => setConnectEmail(e.target.value)}
                required
                autoComplete="email"
                className="rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-foreground transition-colors"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground">Password</label>
              <div className="relative">
                <input
                  type={showConnectPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={connectPassword}
                  onChange={(e) => setConnectPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-foreground transition-colors pr-9"
                />
                <button
                  type="button"
                  onClick={() => setShowConnectPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showConnectPassword ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                </button>
              </div>
            </div>

            {connectError && <p className="text-xs text-destructive">{connectError}</p>}

            <div className="flex gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                disabled={connecting}
                onClick={() => setShowConnectDialog(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={connecting} className="flex-1">
                {connecting ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="size-3.5 animate-spin" />
                    Saving…
                  </span>
                ) : (
                  "Save"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
