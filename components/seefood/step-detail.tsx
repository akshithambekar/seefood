"use client"

import Image from "next/image"
import { ArrowLeft, Clock, Star, Bot } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import type { FoodItem } from "@/lib/mock-data"
import type { Preferences } from "@/components/seefood/step-preferences"
import { buildReason } from "@/lib/reason-builder"

interface StepDetailProps {
  item: FoodItem
  selectedTierIndex: number
  onSelectTier: (index: number) => void
  onOrder: () => void
  onBack: () => void
  preferences?: Preferences
}

export function StepDetail({
  item,
  selectedTierIndex,
  onSelectTier,
  onOrder,
  onBack,
  preferences,
}: StepDetailProps) {
  const selectedTier = item.costTiers[selectedTierIndex]

  return (
    <div className="flex flex-col gap-6 px-1">
      <div className="pt-4">
        <Button
          variant="ghost"
          size="sm"
          onClick={onBack}
          className="-ml-2 mb-3 gap-1.5 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Back
        </Button>
      </div>

      <div className="relative -mx-1 aspect-[16/10] overflow-hidden rounded-2xl">
        <Image
          src={item.image}
          alt={item.dishName}
          fill
          className="object-cover"
          sizes="(max-width: 448px) 100vw, 448px"
          priority
        />
      </div>

      <div className="flex flex-col gap-1">
        <p className="text-sm text-muted-foreground">{item.restaurant}</p>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          {item.dishName}
        </h1>
        <div className="flex items-center gap-4 mt-1 text-sm text-muted-foreground">
          <span className="text-lg font-bold text-foreground">
            ${selectedTier.price.toFixed(2)}
          </span>
          <span className="flex items-center gap-1">
            <Clock className="size-3.5" />
            {item.deliveryTime} min
          </span>
          <span className="flex items-center gap-1">
            <Star className="size-3.5 fill-amber-400 text-amber-400" />
            {item.rating}
            <span className="text-muted-foreground">
              ({item.reviewCount})
            </span>
          </span>
        </div>
        {item.dietary.length > 0 && (
          <div className="flex gap-1.5 mt-2">
            {item.dietary.map((tag) => (
              <Badge key={tag} variant="secondary" className="font-normal">
                {tag}
              </Badge>
            ))}
          </div>
        )}
      </div>

      <p className="text-sm text-muted-foreground leading-relaxed">
        {item.description}
      </p>

      <div className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold text-foreground">Choose an option</h2>
        <RadioGroup
          value={String(selectedTierIndex)}
          onValueChange={(v) => onSelectTier(Number(v))}
          className="gap-2"
        >
          {item.costTiers.map((tier, i) => (
            <label
              key={tier.name}
              className={`flex items-center gap-3 rounded-xl border p-4 cursor-pointer transition-all ${
                selectedTierIndex === i
                  ? "border-foreground bg-secondary"
                  : "border-border hover:bg-secondary/50"
              }`}
            >
              <RadioGroupItem value={String(i)} />
              <div className="flex flex-1 items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    {tier.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {tier.description}
                  </p>
                </div>
                <span className="text-sm font-bold text-foreground">
                  ${tier.price.toFixed(2)}
                </span>
              </div>
            </label>
          ))}
        </RadioGroup>
      </div>

      <div className="flex flex-col gap-2 rounded-xl border border-border bg-secondary/50 p-4">
        <div className="flex items-center gap-2">
          <Bot className="size-4 text-foreground" />
          <h3 className="text-xs font-semibold text-foreground uppercase tracking-wide">
            Why we picked this
          </h3>
        </div>
        <p className="text-sm text-muted-foreground leading-relaxed">
          {preferences && (
            <span className="font-medium text-foreground/90">
              {buildReason(item, preferences)}{" "}
            </span>
          )}
          {item.agentReasoning}
        </p>
      </div>

      <Button
        onClick={onOrder}
        className="h-12 rounded-xl text-base font-semibold w-full mb-4"
      >
        Order Now &middot; ${selectedTier.price.toFixed(2)}
      </Button>
    </div>
  )
}
