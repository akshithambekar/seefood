"use client"

import { ArrowLeft } from "lucide-react"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Button } from "@/components/ui/button"

export type Preferences = {
  maxPrice: number
  maxDelivery: number
  minRating: number
  weights: {
    price: number
    delivery: number
    rating: number
  }
  dietary: {
    vegan: boolean
    halal: boolean
    kosher: boolean
    glutenFree: boolean
    vegetarian: boolean
  }
}

export const defaultPreferences: Preferences = {
  maxPrice: 50,
  maxDelivery: 45,
  minRating: 3.5,
  weights: {
    price: 50,
    delivery: 50,
    rating: 50,
  },
  dietary: {
    vegan: false,
    halal: false,
    kosher: false,
    glutenFree: false,
    vegetarian: false,
  },
}

/**
 * Attempts to reconstruct Preferences from Supermemory profile facts.
 * Profile facts are natural-language strings like "Maximum price: $50".
 * Returns a partial merge over defaults, or null if nothing useful was found.
 */
export function parsePreferencesFromProfile(
  facts: string[]
): Preferences | null {
  const merged = { ...defaultPreferences }
  let found = false
  const joined = facts.join("\n").toLowerCase()

  for (const line of facts) {
    const lower = line.toLowerCase()

    const priceMatch = lower.match(/(?:max(?:imum)?\s+price|price[^:]*?):\s*\$?(\d+)/)
    if (priceMatch) {
      merged.maxPrice = clamp(parseInt(priceMatch[1], 10), 5, 70)
      found = true
    }

    const deliveryMatch = lower.match(
      /(?:max(?:imum)?\s+delivery\s+time|delivery[^:]*?):\s*(\d+)/
    )
    if (deliveryMatch) {
      merged.maxDelivery = clamp(parseInt(deliveryMatch[1], 10), 10, 60)
      found = true
    }

    const ratingMatch = lower.match(
      /(?:min(?:imum)?\s+rating|rating[^:]*?):\s*(\d+(?:\.\d+)?)/
    )
    if (ratingMatch) {
      merged.minRating = clamp(parseFloat(ratingMatch[1]), 0, 5)
      found = true
    }

    const priceWt = lower.match(/price\s+importance:\s*(\d+)/)
    if (priceWt) {
      merged.weights = { ...merged.weights, price: clamp(parseInt(priceWt[1], 10), 0, 100) }
      found = true
    }
    const deliveryWt = lower.match(/delivery\s+(?:time\s+)?importance:\s*(\d+)/)
    if (deliveryWt) {
      merged.weights = { ...merged.weights, delivery: clamp(parseInt(deliveryWt[1], 10), 0, 100) }
      found = true
    }
    const ratingWt = lower.match(/rating\s+importance:\s*(\d+)/)
    if (ratingWt) {
      merged.weights = { ...merged.weights, rating: clamp(parseInt(ratingWt[1], 10), 0, 100) }
      found = true
    }
  }

  const dietaryKeys: { keyword: string; key: keyof Preferences["dietary"] }[] = [
    { keyword: "vegan", key: "vegan" },
    { keyword: "vegetarian", key: "vegetarian" },
    { keyword: "halal", key: "halal" },
    { keyword: "kosher", key: "kosher" },
    { keyword: "gluten-free", key: "glutenFree" },
    { keyword: "gluten free", key: "glutenFree" },
  ]

  for (const { keyword, key } of dietaryKeys) {
    if (joined.includes(keyword)) {
      merged.dietary = { ...merged.dietary, [key]: true }
      found = true
    }
  }

  return found ? merged : null
}

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v))
}

const dietaryFlags: { key: keyof Preferences["dietary"]; label: string }[] = [
  { key: "vegan", label: "Vegan" },
  { key: "vegetarian", label: "Vegetarian" },
  { key: "halal", label: "Halal" },
  { key: "kosher", label: "Kosher" },
  { key: "glutenFree", label: "Gluten-Free" },
]

interface StepPreferencesProps {
  preferences: Preferences
  onPreferencesChange: (prefs: Preferences) => void
  onContinue: () => void
  onBack: () => void
}

function WeightLabel({ value }: { value: number }) {
  if (value <= 20) return <span className="text-muted-foreground">Low</span>
  if (value <= 40) return <span className="text-muted-foreground">Slight</span>
  if (value <= 60) return <span className="text-foreground">Medium</span>
  if (value <= 80) return <span className="text-foreground font-semibold">High</span>
  return <span className="text-foreground font-bold">Critical</span>
}

function PreferenceRow({
  label,
  valueDisplay,
  sliderValue,
  onSliderChange,
  sliderMin,
  sliderMax,
  sliderStep,
  weight,
  onWeightChange,
}: {
  label: string
  valueDisplay: string
  sliderValue: number
  onSliderChange: (v: number) => void
  sliderMin: number
  sliderMax: number
  sliderStep: number
  weight: number
  onWeightChange: (v: number) => void
}) {
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4">
      {/* Preference value control */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-foreground">{label}</span>
          <span className="text-sm font-medium tabular-nums text-foreground">
            {valueDisplay}
          </span>
        </div>
        <Slider
          value={[sliderValue]}
          onValueChange={([v]) => onSliderChange(v)}
          min={sliderMin}
          max={sliderMax}
          step={sliderStep}
        />
      </div>

      {/* Weight / importance control */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">Importance</span>
          <span className="text-xs">
            <WeightLabel value={weight} />
          </span>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex h-1 flex-1 overflow-hidden rounded-full bg-muted">
            {[0, 1, 2, 3, 4].map((segment) => {
              const segmentMin = segment * 20
              const active = weight > segmentMin
              return (
                <button
                  key={segment}
                  onClick={() => onWeightChange((segment + 1) * 20)}
                  className={`flex-1 transition-colors ${
                    active ? "bg-foreground" : "bg-transparent"
                  } ${segment > 0 ? "ml-0.5" : ""}`}
                  aria-label={`Set importance to ${(segment + 1) * 20}%`}
                />
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

export function StepPreferences({
  preferences,
  onPreferencesChange,
  onContinue,
  onBack,
}: StepPreferencesProps) {
  const update = (partial: Partial<Preferences>) =>
    onPreferencesChange({ ...preferences, ...partial })

  const updateWeight = (key: keyof Preferences["weights"], value: number) =>
    update({ weights: { ...preferences.weights, [key]: value } })

  const toggleDietary = (key: keyof Preferences["dietary"]) =>
    update({
      dietary: { ...preferences.dietary, [key]: !preferences.dietary[key] },
    })

  const activeDietaryCount = Object.values(preferences.dietary).filter(Boolean).length

  return (
    <div className="flex flex-col gap-6 px-1">
      {/* Header */}
      <div className="flex flex-col gap-2 pt-4">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors w-fit -ml-1 mb-2"
          aria-label="Go back"
        >
          <ArrowLeft className="size-4" />
          Back
        </button>
        <h1 className="text-3xl font-bold tracking-tight text-foreground text-balance">
          What matters to you?
        </h1>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Set your preferences and how much each one matters. Our agent uses
          weighted scoring to find the perfect match.
        </p>
      </div>

      {/* Preference sliders with weights */}
      <div className="flex flex-col gap-3">
        <PreferenceRow
          label="Price"
          valueDisplay={`Up to $${preferences.maxPrice}`}
          sliderValue={preferences.maxPrice}
          onSliderChange={(v) => update({ maxPrice: v })}
          sliderMin={5}
          sliderMax={70}
          sliderStep={5}
          weight={preferences.weights.price}
          onWeightChange={(v) => updateWeight("price", v)}
        />

        <PreferenceRow
          label="Delivery Time"
          valueDisplay={`Under ${preferences.maxDelivery} min`}
          sliderValue={preferences.maxDelivery}
          onSliderChange={(v) => update({ maxDelivery: v })}
          sliderMin={10}
          sliderMax={60}
          sliderStep={5}
          weight={preferences.weights.delivery}
          onWeightChange={(v) => updateWeight("delivery", v)}
        />

        <PreferenceRow
          label="Rating"
          valueDisplay={preferences.minRating > 0 ? `${preferences.minRating}+ stars` : "Any"}
          sliderValue={preferences.minRating}
          onSliderChange={(v) => update({ minRating: v })}
          sliderMin={0}
          sliderMax={5}
          sliderStep={0.5}
          weight={preferences.weights.rating}
          onWeightChange={(v) => updateWeight("rating", v)}
        />
      </div>

      {/* Dietary flags */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">
            Dietary Preferences
          </h2>
          {activeDietaryCount > 0 && (
            <span className="text-xs text-muted-foreground">
              {activeDietaryCount} active
            </span>
          )}
        </div>
        <div className="flex flex-col gap-0 rounded-xl border border-border bg-card overflow-hidden">
          {dietaryFlags.map((flag, i) => (
            <label
              key={flag.key}
              className={`flex items-center justify-between px-4 py-3.5 cursor-pointer transition-colors hover:bg-secondary ${
                i < dietaryFlags.length - 1 ? "border-b border-border" : ""
              }`}
            >
              <span className="text-sm font-medium text-foreground">
                {flag.label}
              </span>
              <Switch
                checked={preferences.dietary[flag.key]}
                onCheckedChange={() => toggleDietary(flag.key)}
              />
            </label>
          ))}
        </div>
      </div>

      {/* Continue */}
      <Button
        onClick={onContinue}
        className="h-12 rounded-xl text-base font-semibold w-full"
      >
        Find food
      </Button>

      <div className="pb-6" />
    </div>
  )
}
