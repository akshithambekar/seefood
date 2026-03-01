"use client"

import { useState, useEffect, useCallback } from "react"
import { CheckCircle, AlertTriangle, Eye, EyeOff, Loader2, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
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

interface AuthStatus {
  platform: string
  loggedIn: boolean
}

const PLATFORM_NAMES: Record<string, string> = {
  doordash: "DoorDash",
  ubereats:  "Uber Eats",
  grubhub:   "Grubhub",
}

export function StepPayment({ item, tierIndex, location, onNext, onBack }: StepPaymentProps) {
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null)
  const [loading, setLoading] = useState(true)

  const [showConnectDialog, setShowConnectDialog] = useState(false)
  const [connectEmail, setConnectEmail] = useState("")
  const [connectPassword, setConnectPassword] = useState("")
  const [showConnectPassword, setShowConnectPassword] = useState(false)
  const [connectError, setConnectError] = useState<string | null>(null)
  const [connecting, setConnecting] = useState(false)
  const [disconnecting, setDisconnecting] = useState(false)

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
      const [authRes] = await Promise.allSettled([
        fetch(`/api/auth/status?platform=${item.platform}`).then((r) => r.json()) as Promise<AuthStatus>,
      ])

      if (authRes.status === "fulfilled") {
        setAuthStatus(authRes.value)
      } else {
        setAuthStatus({ platform: item.platform, loggedIn: false })
      }

      setLoading(false)
    }
    void init()
  }, [item.platform])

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

  const authReady = authStatus?.loggedIn ?? false
  const canContinue = authReady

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
        <h1 className="text-2xl font-bold tracking-tight">Account</h1>
        <p className="text-sm text-muted-foreground">
          Orders run with a local BrowserUse agent and use your platform account saved payment method.
        </p>
      </div>

      {authReady ? (
        <Alert className="border-green-500/30 bg-green-500/5">
          <CheckCircle className="size-4 text-green-600" />
          <AlertTitle className="text-green-700 dark:text-green-400">
            {platformName} account connected
          </AlertTitle>
          <AlertDescription>
            <Button
              variant="ghost"
              size="sm"
              disabled={disconnecting}
              onClick={handleDisconnect}
              className="mt-1 -ml-3 gap-1 text-xs text-muted-foreground hover:text-destructive"
            >
              {disconnecting ? <Loader2 className="size-3 animate-spin" /> : <Trash2 className="size-3" />}
              Disconnect
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <Alert className="border-amber-500/40 bg-amber-500/5">
          <AlertTriangle className="size-4 text-amber-600" />
          <AlertTitle className="text-amber-800 dark:text-amber-400">
            Connect your {platformName} account
          </AlertTitle>
          <AlertDescription className="text-amber-700 dark:text-amber-500">
            <p>Your credentials are encrypted and only used by the ordering agent.</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setConnectError(null)
                setShowConnectDialog(true)
              }}
              className="mt-2 w-fit border-amber-500/40 text-amber-800 dark:text-amber-400 hover:bg-amber-500/10"
            >
              Connect {platformName}
            </Button>
          </AlertDescription>
        </Alert>
      )}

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
          {`Connect your ${platformName} account to continue`}
        </p>
      )}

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
              <Label className="text-xs text-muted-foreground">Email</Label>
              <Input
                type="email"
                placeholder="you@example.com"
                value={connectEmail}
                onChange={(e) => setConnectEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label className="text-xs text-muted-foreground">Password</Label>
              <div className="relative">
                <Input
                  type={showConnectPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={connectPassword}
                  onChange={(e) => setConnectPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  className="pr-9"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-1 top-1/2 -translate-y-1/2 size-7"
                  onClick={() => setShowConnectPassword((v) => !v)}
                >
                  {showConnectPassword ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                </Button>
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
