"use client"

import { Check, Clock } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import type { FoodItem } from "@/lib/mock-data"
import type { OrderResult } from "@/lib/order-execution/types"

interface StepConfirmationProps {
  open: boolean
  item: FoodItem
  tierPrice: number
  orderResult: OrderResult | null
  onOrderAgain: () => void
}

export function StepConfirmation({
  open,
  item,
  tierPrice,
  orderResult,
  onOrderAgain,
}: StepConfirmationProps) {
  const total = orderResult?.confirmed_total ?? tierPrice
  const deliveryMinutes = orderResult?.estimated_delivery_minutes ?? item.deliveryTime

  return (
    <Dialog open={open}>
      <DialogContent showCloseButton={false} className="max-w-sm mx-auto">
        <DialogHeader className="items-center gap-4 pt-4">
          <div className="flex size-16 items-center justify-center rounded-full bg-primary animate-in zoom-in-0 duration-500">
            <Check className="size-8 text-primary-foreground" strokeWidth={3} />
          </div>
          <div className="flex flex-col items-center gap-1">
            <DialogTitle className="text-2xl font-bold text-center">
              Order Placed!
            </DialogTitle>
            <DialogDescription className="text-center">
              {orderResult?.confirmation_message ??
                "Your agent has successfully placed the order"}
            </DialogDescription>
          </div>
        </DialogHeader>

        <Card className="py-0 shadow-none bg-secondary/50 mt-2">
          <CardContent className="flex flex-col gap-3 p-4">
            {orderResult?.order_id && (
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Order ID</span>
                <span className="text-sm font-mono font-medium text-foreground">
                  {orderResult.order_id}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Restaurant</span>
              <span className="text-sm font-medium text-foreground">
                {item.restaurant}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Item</span>
              <span className="text-sm font-medium text-foreground">
                {item.dishName}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Platform</span>
              <span className="text-sm font-medium text-foreground capitalize">
                {item.platform}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Total</span>
              <span className="text-sm font-bold text-foreground">
                ${total.toFixed(2)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">
                Est. Delivery
              </span>
              <span className="flex items-center gap-1 text-sm font-medium text-foreground">
                <Clock className="size-3.5" />
                {deliveryMinutes} min
              </span>
            </div>
          </CardContent>
        </Card>

        <DialogFooter className="flex flex-col gap-2 pt-2 sm:flex-col">
          <Button
            onClick={onOrderAgain}
            className="h-11 rounded-xl text-sm font-semibold w-full"
          >
            Order Again
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
