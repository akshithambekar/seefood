"use client"

import { useState, useEffect, useRef } from "react"
import { Check, AlertCircle } from "lucide-react"
import { Spinner } from "@/components/ui/spinner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert"
import { AgentCardVisual } from "@/components/seefood/agent-card-visual"
import { AgentStreamPanel, AgentStreamToggle } from "@/components/seefood/agent-stream-panel"
import { agentCheckoutSteps } from "@/lib/mock-data"
import type { FoodItem } from "@/lib/mock-data"
import type { OrderResult } from "@/lib/order-execution/types"

interface StepCheckoutProps {
  item: FoodItem
  tierIndex: number
  location: string
  onComplete: (result: OrderResult) => void
  onError: (error: string) => void
  onBack: () => void
}

const POLL_INTERVAL_MS = 3_000
const TIMEOUT_MS = 10 * 60 * 1_000

export function StepCheckout({ item, tierIndex, location, onComplete, onError, onBack }: StepCheckoutProps) {
  const [currentStep, setCurrentStep] = useState(0)
  const [completedSteps, setCompletedSteps] = useState<number[]>([])
  const [orderError, setOrderError] = useState<string | null>(null)
  const [orderId, setOrderId] = useState<string | null>(null)
  const [streamOpen, setStreamOpen] = useState(false)
  const hasStartedOrder = useRef(false)
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    if (hasStartedOrder.current) return
    hasStartedOrder.current = true

    const tier = item.costTiers[tierIndex]

    async function startOrder() {
      try {
        const res = await fetch("/api/order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            platform: item.platform,
            restaurant_name: item.restaurant,
            items: [{ name: `${item.dishName} (${tier.name})`, quantity: 1 }],
            estimated_price: tier.price,
            estimated_delivery_time: item.deliveryTime,
            delivery_address: location,
            payment_method: "platform_saved_payment",
          }),
        })

        const data = (await res.json()) as { orderId?: string; error?: string }

        if (!data.orderId) {
          const msg = data.error ?? "Failed to create order"
          setOrderError(msg)
          onError(msg)
          return
        }

        setOrderId(data.orderId)
        setStreamOpen(true)
        const orderId = data.orderId
        const startedAt = Date.now()

        pollIntervalRef.current = setInterval(async () => {
          if (Date.now() - startedAt > TIMEOUT_MS) {
            clearInterval(pollIntervalRef.current!)
            const msg = "Order timed out after 10 minutes"
            setOrderError(msg)
            onError(msg)
            return
          }

          try {
            const pollRes = await fetch(`/api/order/${orderId}`)
            const pollData = (await pollRes.json()) as {
              id: string
              status: string
              result?: {
                success: boolean
                order_id?: string | null
                total_charged?: string | null
                estimated_delivery_minutes?: number | null
                error?: string | null
              }
            }

            if (pollData.status === "completed" && pollData.result) {
              clearInterval(pollIntervalRef.current!)
              const r = pollData.result
              onComplete({
                status: "success",
                order_id: r.order_id ?? undefined,
                confirmed_total: r.total_charged
                  ? parseFloat(r.total_charged.replace(/[^0-9.]/g, ""))
                  : undefined,
                estimated_delivery_minutes: r.estimated_delivery_minutes ?? undefined,
              })
            } else if (pollData.status === "failed") {
              clearInterval(pollIntervalRef.current!)
              const msg = (pollData.result?.error) ?? "Order failed"
              setOrderError(msg)
              onError(msg)
            }
          } catch {
            // transient network error — keep polling
          }
        }, POLL_INTERVAL_MS)
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Network error"
        setOrderError(msg)
        onError(msg)
      }
    }

    void startOrder()

    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current)
    }
  }, [item, tierIndex, location, onComplete, onError])

  useEffect(() => {
    if (orderError) return
    if (currentStep < agentCheckoutSteps.length) {
      const timer = setTimeout(() => {
        setCompletedSteps((prev) => [...prev, currentStep])
        if (currentStep < agentCheckoutSteps.length - 1) {
          setTimeout(() => setCurrentStep((s) => s + 1), 400)
        }
      }, 1800)
      return () => clearTimeout(timer)
    }
  }, [currentStep, orderError])

  const isOrderActive = !orderError && orderId !== null

  return (
    <div className="flex flex-col items-center gap-8 px-1 py-8">
      {/* Agent stream panel (floating overlay) */}
      <AgentStreamPanel
        orderId={orderId}
        platform={item.platform}
        open={streamOpen}
        onClose={() => setStreamOpen(false)}
      />

      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          {orderError ? "Order Failed" : "Placing your order"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {orderError
            ? "Something went wrong — see details below"
            : "Your AI agent is handling everything"}
        </p>
      </div>

      <AgentCardVisual />

      <div className="flex w-full flex-col gap-3">
        {agentCheckoutSteps.map((step, i) => {
          const isCompleted = completedSteps.includes(i)
          const isActive = currentStep === i && !isCompleted
          const isPending = i > currentStep

          return (
            <Card
              key={step}
              className={`py-0 shadow-none transition-all duration-300 ${
                orderError
                  ? "border-destructive/30 opacity-50"
                  : isCompleted
                    ? "border-foreground/20 bg-secondary"
                    : isActive
                      ? "border-foreground shadow-sm"
                      : "opacity-40"
              }`}
            >
              <CardContent className="flex items-center gap-3 p-4">
                <div className="flex size-6 shrink-0 items-center justify-center">
                  {isCompleted ? (
                    <div className="flex size-6 items-center justify-center rounded-full bg-primary animate-in zoom-in-50 duration-200">
                      <Check className="size-3.5 text-primary-foreground" />
                    </div>
                  ) : isActive && !orderError ? (
                    <Spinner className="size-5 text-foreground" />
                  ) : (
                    <div className="size-2 rounded-full bg-muted-foreground/30" />
                  )}
                </div>
                <p
                  className={`text-sm transition-colors ${
                    isPending
                      ? "text-muted-foreground"
                      : "text-foreground font-medium"
                  }`}
                >
                  {isCompleted
                    ? step.replace("...", "").replace("Agent o", "O").replace("agent", "Agent")
                    : step}
                </p>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {orderError && (
        <Alert variant="destructive" className="w-full">
          <AlertCircle className="size-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription className="flex flex-col gap-3">
            <p>{orderError}</p>
            <Button
              variant="outline"
              size="sm"
              className="w-fit"
              onClick={onBack}
            >
              Try Again
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Toggle to reopen the stream panel */}
      {orderId && !streamOpen && (
        <AgentStreamToggle
          onClick={() => setStreamOpen(true)}
          isActive={isOrderActive}
          platform={item.platform}
        />
      )}

      <div className="flex items-center gap-3">
        <Badge variant="outline" className="text-xs font-normal gap-1.5">
          Powered by browser-use
        </Badge>
        <Badge variant="outline" className="text-xs font-normal gap-1.5">
          Uses platform saved payment
        </Badge>
      </div>
    </div>
  )
}
