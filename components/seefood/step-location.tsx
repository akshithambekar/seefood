"use client"

import { MapPin, Navigation, ArrowLeft } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { savedAddresses } from "@/lib/mock-data"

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
  return (
    <div className="flex flex-col gap-8 px-1">
      <div className="flex flex-col gap-2 pt-4">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors w-fit -ml-1 mb-2"
          aria-label="Go back"
        >
          <ArrowLeft className="size-4" />
          Back
        </button>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          Where should we deliver?
        </h1>
      </div>

      <div className="relative">
        <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        <Input
          placeholder="Enter your address..."
          value={location}
          onChange={(e) => onLocationChange(e.target.value)}
          className="h-12 pl-10 text-base rounded-xl"
        />
      </div>

      <button
        onClick={() => onLocationChange("Current Location")}
        className="flex items-center gap-3 rounded-xl border border-border p-4 text-left transition-all hover:bg-secondary"
      >
        <div className="flex size-10 items-center justify-center rounded-full bg-secondary">
          <Navigation className="size-4 text-foreground" />
        </div>
        <div>
          <p className="text-sm font-semibold text-foreground">
            Use current location
          </p>
          <p className="text-xs text-muted-foreground">
            Allow location access to auto-detect
          </p>
        </div>
      </button>

      {savedAddresses.length > 0 && (
        <div className="flex flex-col gap-3">
          <p className="text-sm font-medium text-muted-foreground">
            Saved addresses
          </p>
          <div className="flex flex-col gap-2">
            {savedAddresses.map((addr) => (
              <button
                key={addr.label}
                onClick={() => onLocationChange(addr.address)}
                className="flex items-center gap-3 rounded-xl border border-border p-4 text-left transition-all hover:bg-secondary"
              >
                <div className="flex size-10 items-center justify-center rounded-full bg-secondary">
                  <MapPin className="size-4 text-foreground" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    {addr.label}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {addr.address}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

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
