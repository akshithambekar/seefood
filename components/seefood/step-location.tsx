"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { MapPin, Navigation, ArrowLeft, Loader2 } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

interface Prediction {
  description: string
  placeId: string
  mainText: string
  secondaryText: string
}

interface StepLocationProps {
  location: string
  onLocationChange: (location: string) => void
  onContinue: () => void
  onBack: () => void
}

export function StepLocation({
  location,
  onLocationChange,
  onContinue,
  onBack,
}: StepLocationProps) {
  const [predictions, setPredictions] = useState<Prediction[]>([])
  const [loading, setLoading] = useState(false)
  const [geoLoading, setGeoLoading] = useState(false)
  const [showDropdown, setShowDropdown] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const fetchPredictions = useCallback(async (input: string) => {
    if (input.trim().length < 2) {
      setPredictions([])
      setShowDropdown(false)
      return
    }

    setLoading(true)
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
      setLoading(false)
    }
  }, [])

  const handleInputChange = (value: string) => {
    onLocationChange(value)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => fetchPredictions(value), 300)
  }

  const handleSelect = (prediction: Prediction) => {
    onLocationChange(prediction.description)
    setPredictions([])
    setShowDropdown(false)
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
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setShowDropdown(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [])

  return (
    <div className="flex flex-col gap-8 px-1">
      <div className="flex flex-col gap-2 pt-4">
        <Button
          variant="ghost"
          size="sm"
          onClick={onBack}
          className="-ml-2 mb-2 gap-1.5 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Back
        </Button>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          Where should we deliver?
        </h1>
      </div>

      <div ref={containerRef} className="relative">
        <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground z-10" />
        {loading && (
          <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground animate-spin" />
        )}
        <Input
          placeholder="Enter your address..."
          value={location}
          onChange={(e) => handleInputChange(e.target.value)}
          onFocus={() => {
            if (predictions.length > 0) setShowDropdown(true)
          }}
          className="h-12 pl-10 text-base rounded-xl"
          autoComplete="off"
        />

        {showDropdown && predictions.length > 0 && (
          <div className="absolute top-full left-0 right-0 z-50 mt-1 rounded-xl border border-border bg-background shadow-lg overflow-hidden">
            {predictions.map((p) => (
              <button
                key={p.placeId}
                onClick={() => handleSelect(p)}
                className="flex items-center gap-3 w-full px-4 py-3 text-left transition-colors hover:bg-secondary"
              >
                <MapPin className="size-4 text-muted-foreground shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">
                    {p.mainText}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {p.secondaryText}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <Card
        role="button"
        tabIndex={0}
        onClick={!geoLoading ? handleCurrentLocation : undefined}
        className={`py-0 shadow-none cursor-pointer transition-all hover:bg-secondary ${geoLoading ? "opacity-60" : ""}`}
      >
        <CardContent className="flex items-center gap-3 p-4">
          <div className="flex size-10 items-center justify-center rounded-full bg-secondary">
            {geoLoading ? (
              <Loader2 className="size-4 text-foreground animate-spin" />
            ) : (
              <Navigation className="size-4 text-foreground" />
            )}
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">
              Use current location
            </p>
            <p className="text-xs text-muted-foreground">
              {geoLoading
                ? "Detecting your location..."
                : "Allow location access to auto-detect"}
            </p>
          </div>
        </CardContent>
      </Card>

      <Button
        onClick={onContinue}
        disabled={location.trim().length === 0}
        className="h-12 rounded-xl text-base font-semibold w-full"
      >
        Continue
      </Button>
    </div>
  )
}
