"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import {
  Search,
  MapPin,
  CreditCard,
  SlidersHorizontal,
  Navigation,
  Loader2,
  Check,
} from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { CategoryChip } from "@/components/seefood/category-chip"
import { categories } from "@/lib/mock-data"
import type { Preferences } from "@/components/seefood/step-preferences"

interface Prediction {
  description: string
  placeId: string
  mainText: string
  secondaryText: string
}

const dietaryLabels: Record<string, string> = {
  vegan: "Vegan",
  vegetarian: "Vegetarian",
  halal: "Halal",
  kosher: "Kosher",
  glutenFree: "Gluten-Free",
}

interface StepHomeProps {
  userName: string
  query: string
  selectedCategory: string
  location: string
  preferences: Preferences
  savedPayment: string | null
  onQueryChange: (q: string) => void
  onCategorySelect: (cat: string) => void
  onLocationChange: (loc: string) => void
  onPreferencesChange: (prefs: Preferences) => void
  onContinue: () => void
}

function PreferenceSummary({ prefs }: { prefs: Preferences }) {
  const parts = [
    `$${prefs.maxPrice} max`,
    `${prefs.maxDelivery} min`,
    `${prefs.minRating}+ stars`,
  ]
  const active = Object.entries(prefs.dietary)
    .filter(([, v]) => v)
    .map(([k]) => dietaryLabels[k] || k)

  return (
    <div>
      <span className="text-sm text-foreground">{parts.join(" · ")}</span>
      {active.length > 0 && (
        <span className="text-xs text-muted-foreground block mt-0.5">
          {active.join(", ")}
        </span>
      )}
    </div>
  )
}

export function StepHome({
  userName,
  query,
  selectedCategory,
  location,
  preferences,
  savedPayment,
  onQueryChange,
  onCategorySelect,
  onLocationChange,
  onPreferencesChange,
  onContinue,
}: StepHomeProps) {
  const [editing, setEditing] = useState<"location" | "preferences" | null>(
    null
  )

  // --- Location autocomplete ---
  const [predictions, setPredictions] = useState<Prediction[]>([])
  const [loadingPreds, setLoadingPreds] = useState(false)
  const [geoLoading, setGeoLoading] = useState(false)
  const [showDropdown, setShowDropdown] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const fetchPredictions = useCallback(async (input: string) => {
    if (input.trim().length < 2) {
      setPredictions([])
      setShowDropdown(false)
      return
    }
    setLoadingPreds(true)
    try {
      const res = await fetch(
        `/api/places/autocomplete?input=${encodeURIComponent(input)}`
      )
      const data = await res.json()
      setPredictions(data.predictions ?? [])
      setShowDropdown((data.predictions ?? []).length > 0)
    } catch {
      setPredictions([])
    } finally {
      setLoadingPreds(false)
    }
  }, [])

  const handleLocationInput = (value: string) => {
    onLocationChange(value)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => fetchPredictions(value), 300)
  }

  const handleSelectPrediction = (p: Prediction) => {
    onLocationChange(p.description)
    setPredictions([])
    setShowDropdown(false)
    setEditing(null)
  }

  const handleCurrentLocation = async () => {
    if (!navigator.geolocation) {
      onLocationChange("Current Location")
      return
    }
    setGeoLoading(true)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch(
            `/api/places/reverse-geocode?lat=${pos.coords.latitude}&lng=${pos.coords.longitude}`
          )
          const data = await res.json()
          onLocationChange(data.address || "Current Location")
        } catch {
          onLocationChange("Current Location")
        } finally {
          setGeoLoading(false)
          setEditing(null)
        }
      },
      () => {
        onLocationChange("Current Location")
        setGeoLoading(false)
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    )
  }

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      )
        setShowDropdown(false)
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [])

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [])

  // --- Preferences helpers ---
  const prefsUpdate = (partial: Partial<Preferences>) =>
    onPreferencesChange({ ...preferences, ...partial })

  const canContinue =
    (query.trim().length > 0 || selectedCategory.length > 0) &&
    location.trim().length > 0

  return (
    <div className="flex flex-col gap-6 px-1">
      {/* Greeting */}
      <div className="pt-6">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          Welcome back{userName ? `, ${userName}` : ""}
        </h1>
        <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
          Your agent remembers your preferences. Just tell us what you want.
        </p>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        <Input
          placeholder="Search for a dish or cuisine..."
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          className="h-12 pl-10 text-base rounded-xl"
        />
      </div>

      {/* Categories */}
      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => (
          <CategoryChip
            key={cat.id}
            label={cat.name}
            selected={selectedCategory === cat.id}
            onClick={() =>
              onCategorySelect(selectedCategory === cat.id ? "" : cat.id)
            }
          />
        ))}
      </div>

      {/* Confirmation cards */}
      <div className="flex flex-col gap-2">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          Quick confirm
        </p>

        <Card className="py-0 shadow-none overflow-visible">
          <CardContent className="flex items-center justify-between p-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary">
                <MapPin className="size-4 text-foreground" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">Deliver to</p>
                <p className="text-sm font-medium text-foreground truncate">
                  {location || "Not set"}
                </p>
              </div>
            </div>
            {editing !== "location" && location && (
              <div className="flex items-center gap-2 shrink-0 ml-3">
                <div className="flex size-5 items-center justify-center rounded-full bg-foreground">
                  <Check className="size-3 text-background" />
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs text-muted-foreground"
                  onClick={() => setEditing("location")}
                >
                  Change
                </Button>
              </div>
            )}
            {editing !== "location" && !location && (
              <Button
                variant="ghost"
                size="sm"
                className="text-xs shrink-0 ml-3"
                onClick={() => setEditing("location")}
              >
                Set address
              </Button>
            )}
            {editing === "location" && (
              <Button
                variant="ghost"
                size="sm"
                className="text-xs text-muted-foreground shrink-0 ml-3"
                onClick={() => setEditing(null)}
              >
                Done
              </Button>
            )}
          </CardContent>

          {editing === "location" && (
            <div className="px-4 pb-4 animate-in fade-in-0 slide-in-from-top-1 duration-200">
              <Separator className="mb-3" />
              <div ref={dropdownRef} className="relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground z-10" />
                {loadingPreds && (
                  <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground animate-spin" />
                )}
                <Input
                  placeholder="Enter your address..."
                  value={location}
                  onChange={(e) => handleLocationInput(e.target.value)}
                  onFocus={() => {
                    if (predictions.length > 0) setShowDropdown(true)
                  }}
                  className="h-10 pl-10 text-sm rounded-lg"
                  autoComplete="off"
                  autoFocus
                />
                {showDropdown && predictions.length > 0 && (
                  <div className="absolute top-full left-0 right-0 z-50 mt-1 rounded-lg border border-border bg-background shadow-lg overflow-hidden">
                    {predictions.map((p) => (
                      <Button
                        key={p.placeId}
                        variant="ghost"
                        className="flex items-center gap-3 w-full px-3 py-2.5 h-auto justify-start rounded-none"
                        onClick={() => handleSelectPrediction(p)}
                      >
                        <MapPin className="size-3.5 text-muted-foreground shrink-0" />
                        <div className="min-w-0 text-left">
                          <p className="text-sm font-medium text-foreground truncate">
                            {p.mainText}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {p.secondaryText}
                          </p>
                        </div>
                      </Button>
                    ))}
                  </div>
                )}
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="mt-2.5 gap-2 text-muted-foreground"
                disabled={geoLoading}
                onClick={handleCurrentLocation}
              >
                {geoLoading ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Navigation className="size-3.5" />
                )}
                Use current location
              </Button>
            </div>
          )}
        </Card>

        <Card className="py-0 shadow-none">
          <CardContent className="flex items-center justify-between p-4">
            <div className="flex items-center gap-3">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary">
                <CreditCard className="size-4 text-foreground" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Pay with</p>
                <p className="text-sm font-medium text-foreground">
                  {savedPayment || "Saved card"}
                </p>
              </div>
            </div>
            <div className="flex size-5 items-center justify-center rounded-full bg-foreground">
              <Check className="size-3 text-background" />
            </div>
          </CardContent>
        </Card>

        <Card className="py-0 shadow-none overflow-hidden">
          <CardContent className="flex items-center justify-between p-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary">
                <SlidersHorizontal className="size-4 text-foreground" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">Preferences</p>
                <PreferenceSummary prefs={preferences} />
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 ml-3">
              {editing !== "preferences" && (
                <div className="flex size-5 items-center justify-center rounded-full bg-foreground">
                  <Check className="size-3 text-background" />
                </div>
              )}
              <Button
                variant="ghost"
                size="sm"
                className="text-xs text-muted-foreground"
                onClick={() =>
                  setEditing(editing === "preferences" ? null : "preferences")
                }
              >
                {editing === "preferences" ? "Done" : "Edit"}
              </Button>
            </div>
          </CardContent>

          {editing === "preferences" && (
            <div className="px-4 pb-4 animate-in fade-in-0 slide-in-from-top-1 duration-200">
              <Separator className="mb-3" />
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs text-muted-foreground">
                      Max Price
                    </Label>
                    <span className="text-xs font-semibold text-foreground tabular-nums">
                      ${preferences.maxPrice}
                    </span>
                  </div>
                  <Slider
                    value={[preferences.maxPrice]}
                    onValueChange={([v]) => prefsUpdate({ maxPrice: v })}
                    min={5}
                    max={70}
                    step={5}
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs text-muted-foreground">
                      Max Delivery
                    </Label>
                    <span className="text-xs font-semibold text-foreground tabular-nums">
                      {preferences.maxDelivery} min
                    </span>
                  </div>
                  <Slider
                    value={[preferences.maxDelivery]}
                    onValueChange={([v]) => prefsUpdate({ maxDelivery: v })}
                    min={10}
                    max={60}
                    step={5}
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs text-muted-foreground">
                      Min Rating
                    </Label>
                    <span className="text-xs font-semibold text-foreground tabular-nums">
                      {preferences.minRating > 0
                        ? `${preferences.minRating}+`
                        : "Any"}
                    </span>
                  </div>
                  <Slider
                    value={[preferences.minRating]}
                    onValueChange={([v]) => prefsUpdate({ minRating: v })}
                    min={0}
                    max={5}
                    step={0.5}
                  />
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {Object.entries(dietaryLabels).map(([key, label]) => {
                    const isActive =
                      preferences.dietary[key as keyof Preferences["dietary"]]
                    return (
                      <Badge
                        key={key}
                        variant={isActive ? "default" : "outline"}
                        className={`cursor-pointer px-3 py-1 text-xs ${
                          isActive ? "" : "hover:bg-secondary"
                        }`}
                        onClick={() =>
                          prefsUpdate({
                            dietary: {
                              ...preferences.dietary,
                              [key]: !isActive,
                            },
                          })
                        }
                      >
                        {label}
                      </Badge>
                    )
                  })}
                </div>
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Find food */}
      <Button
        onClick={onContinue}
        disabled={!canContinue}
        className="h-12 rounded-xl text-base font-semibold w-full"
      >
        Find food
      </Button>

      <div className="pb-6" />
    </div>
  )
}
