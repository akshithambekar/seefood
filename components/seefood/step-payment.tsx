"use client"

import { useState, useEffect, useCallback } from "react"
import { CreditCard, CheckCircle, AlertTriangle, Eye, EyeOff, Loader2, X, Copy, Check, WifiOff, Wifi } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert"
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

  // Worker token dialog state
  const [showTokenDialog, setShowTokenDialog] = useState(false)
  const [generatingToken, setGeneratingToken] = useState(false)
  const [workerToken, setWorkerToken] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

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
      setAuthStatus({ platform: item.platform, loggedIn: false, workerConnected: false })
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
        setAuthStatus({ platform: item.platform, loggedIn: false, workerConnected: false })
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

  async function handleGenerateToken() {
    setGeneratingToken(true)
    try {
      const res = await fetch("/api/worker/token", { method: "POST" })
      const data = await res.json() as { token?: string; error?: string }
      if (data.token) {
        setWorkerToken(data.token)
        setShowTokenDialog(true)
      }
    } catch {
      // silently fail
    } finally {
      setGeneratingToken(false)
    }
  }

  async function handleCopyToken() {
    if (!workerToken) return
    await navigator.clipboard.writeText(workerToken)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const cardReady = savedCard?.hasCard && !showForm
  const workerConnected = authStatus?.workerConnected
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

  const railwayUrl = typeof window !== "undefined" ? window.location.origin : "https://your-app.up.railway.app"

  return (
    <div className="flex flex-col gap-6 py-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight">Payment</h1>
        <p className="text-sm text-muted-foreground">
          Your card is encrypted and stored securely in the cloud.
        </p>
      </div>

      {savedCard?.hasCard && !showForm && (
        <Card className="py-0 shadow-none">
          <CardContent className="flex items-center justify-between p-4">
            <div className="flex items-center gap-3">
              <div className="flex size-9 items-center justify-center rounded-lg bg-foreground/5">
                <CreditCard className="size-4 text-foreground" />
              </div>
              <div>
                <p className="text-sm font-medium">{savedCard.label ?? `Card •••• ${savedCard.last4}`}</p>
                <p className="text-xs text-muted-foreground">•••• •••• •••• {savedCard.last4}</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                className="text-xs text-muted-foreground"
                onClick={() => setShowForm(true)}
              >
                Change
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-7 text-muted-foreground hover:text-destructive"
                onClick={handleDeleteCard}
              >
                <X className="size-3.5" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Card input form */}
      {showForm && (
        <form onSubmit={handleSaveCard} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs text-muted-foreground">Card number</Label>
            <Input
              type="text"
              inputMode="numeric"
              placeholder="1234 5678 9012 3456"
              value={form.card_number}
              onChange={(e) => handleFormChange("card_number", formatCardNumber(e.target.value))}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs text-muted-foreground">Expiry (MM/YY)</Label>
              <Input
                type="text"
                inputMode="numeric"
                placeholder="MM/YY"
                value={form.expiry}
                onChange={(e) => handleFormChange("expiry", formatExpiry(e.target.value))}
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs text-muted-foreground">CVV</Label>
              <div className="relative">
                <Input
                  type={showCvv ? "text" : "password"}
                  inputMode="numeric"
                  placeholder="123"
                  value={form.cvv}
                  onChange={(e) => handleFormChange("cvv", e.target.value.replace(/\D/g, "").slice(0, 4))}
                  required
                  className="pr-9"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-1 top-1/2 -translate-y-1/2 size-7"
                  onClick={() => setShowCvv((v) => !v)}
                >
                  {showCvv ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                </Button>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label className="text-xs text-muted-foreground">Cardholder name</Label>
            <Input
              type="text"
              placeholder="Jane Smith"
              value={form.cardholder_name}
              onChange={(e) => handleFormChange("cardholder_name", e.target.value)}
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label className="text-xs text-muted-foreground">Billing ZIP</Label>
            <Input
              type="text"
              inputMode="numeric"
              placeholder="10001"
              value={form.billing_zip}
              onChange={(e) => handleFormChange("billing_zip", e.target.value.replace(/\D/g, "").slice(0, 10))}
              required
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

      {workerConnected ? (
        <Alert className="border-green-500/30 bg-green-500/5">
          <Wifi className="size-4 text-green-600" />
          <AlertTitle className="text-green-700 dark:text-green-400">
            Worker connected
          </AlertTitle>
        </Alert>
      ) : (
        <Alert className="border-amber-500/40 bg-amber-500/5">
          <WifiOff className="size-4 text-amber-600" />
          <AlertTitle className="text-amber-800 dark:text-amber-400">
            Local worker not connected
          </AlertTitle>
          <AlertDescription className="text-amber-700 dark:text-amber-500">
            <p>
              To place orders, run the worker on your machine. It uses your local browser cookies to
              authenticate with {platformName}.
            </p>
            <Button
              variant="outline"
              size="sm"
              disabled={generatingToken}
              onClick={handleGenerateToken}
              className="mt-2 w-fit border-amber-500/40 text-amber-800 dark:text-amber-400 hover:bg-amber-500/10"
            >
              {generatingToken ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="size-3 animate-spin" />
                  Generating…
                </span>
              ) : (
                "Generate worker token"
              )}
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {authStatus?.loggedIn ? (
        <Alert className="border-green-500/30 bg-green-500/5">
          <CheckCircle className="size-4 text-green-600" />
          <AlertTitle className="text-green-700 dark:text-green-400">
            Logged into {platformName} ✓
          </AlertTitle>
        </Alert>
      ) : (
        <Alert className="border-amber-500/40 bg-amber-500/5">
          <AlertTriangle className="size-4 text-amber-600" />
          <AlertTitle className="text-amber-800 dark:text-amber-400">
            Agent needs {platformName} login
          </AlertTitle>
          <AlertDescription className="text-amber-700 dark:text-amber-500">
            <p>
              Run this command on your machine to authenticate your agent:
            </p>
            <code className="mt-1 block rounded-md bg-amber-500/10 px-2.5 py-1.5 text-xs font-mono text-amber-900 dark:text-amber-300 break-all">
              python agents/auth/setup_auth.py --platforms {item.platform}
            </code>
            <p className="mt-1">After running it, click below to verify.</p>
            <Button
              variant="outline"
              size="sm"
              disabled={checkingAuth}
              onClick={handleConfirmLogin}
              className="mt-2 w-fit border-amber-500/40 text-amber-800 dark:text-amber-400 hover:bg-amber-500/10"
            >
              {checkingAuth ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="size-3 animate-spin" />
                  Checking…
                </span>
              ) : (
                "I'm now logged in"
              )}
            </Button>
            {userConfirmedLogin && !authStatus?.loggedIn && (
              <p className="mt-1">
                Still not detected — you can continue anyway if you&apos;re sure you&apos;re logged in.
              </p>
            )}
          </AlertDescription>
        </Alert>
      )}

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

      {/* Worker token dialog */}
      <Dialog open={showTokenDialog} onOpenChange={setShowTokenDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Worker token generated</DialogTitle>
            <DialogDescription>
              Copy this token — it will only be shown once. Use it to start your local worker.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4 pt-2">
            <div className="flex items-center gap-2">
              <code className="flex-1 rounded-lg bg-muted px-3 py-2 text-xs font-mono break-all select-all">
                {workerToken}
              </code>
              <Button variant="outline" size="sm" onClick={handleCopyToken} className="shrink-0">
                {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              </Button>
            </div>

            <div className="flex flex-col gap-2">
              <p className="text-xs font-medium text-muted-foreground">Add to agents/.env on your machine:</p>
              <pre className="rounded-lg bg-muted px-3 py-2 text-xs font-mono overflow-x-auto whitespace-pre-wrap">{`WORKER_TOKEN=${workerToken ?? ""}
RAILWAY_URL=${railwayUrl}`}</pre>
            </div>

            <div className="flex flex-col gap-2">
              <p className="text-xs font-medium text-muted-foreground">Then run the worker:</p>
              <code className="rounded-lg bg-muted px-3 py-2 text-xs font-mono">
                python agents/worker.py
              </code>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
