"use client"

import { useState, useCallback } from "react"
import {
  SignInButton,
  SignUpButton,
  SignedIn,
  SignedOut,
  UserButton,
} from "@clerk/nextjs"
import { StepLanding } from "@/components/seefood/step-landing"
import { StepIndicator } from "@/components/seefood/step-indicator"
import { StepWelcome } from "@/components/seefood/step-welcome"
import { StepLocation } from "@/components/seefood/step-location"
import { StepPreferences, defaultPreferences } from "@/components/seefood/step-preferences"
import type { Preferences } from "@/components/seefood/step-preferences"
import { StepResults } from "@/components/seefood/step-results"
import { StepDetail } from "@/components/seefood/step-detail"
import { StepPayment } from "@/components/seefood/step-payment"
import { StepCheckout } from "@/components/seefood/step-checkout"
import { StepConfirmation } from "@/components/seefood/step-confirmation"
import type { FoodItem } from "@/lib/mock-data"
import type { OrderResult } from "@/lib/order-execution/types"

const TOTAL_STEPS = 6

export default function Home() {
  const [started, setStarted] = useState(false)
  const [step, setStep] = useState(0)
  const [query, setQuery] = useState("")
  const [selectedCategory, setSelectedCategory] = useState("")
  const [location, setLocation] = useState("")
  const [preferences, setPreferences] = useState<Preferences>(defaultPreferences)
  const [selectedItem, setSelectedItem] = useState<FoodItem | null>(null)
  const [selectedTierIndex, setSelectedTierIndex] = useState(0)
  const [showConfirmation, setShowConfirmation] = useState(false)
  const [direction, setDirection] = useState<"forward" | "back">("forward")
  const [orderResult, setOrderResult] = useState<OrderResult | null>(null)

  const goForward = useCallback(() => {
    setDirection("forward")
    setStep((s) => s + 1)
  }, [])

  const goBack = useCallback(() => {
    setDirection("back")
    setStep((s) => s - 1)
  }, [])

  const handleSelectItem = useCallback(
    (item: FoodItem) => {
      setSelectedItem(item)
      setSelectedTierIndex(0)
      goForward()
    },
    [goForward]
  )

  const handleCheckoutComplete = useCallback((result: OrderResult) => {
    setOrderResult(result)
    setShowConfirmation(true)
  }, [])

  const handleCheckoutError = useCallback((_error: string) => {}, [])

  const handleOrderAgain = useCallback(() => {
    setShowConfirmation(false)
    setOrderResult(null)
    setStarted(false)
    setStep(0)
    setQuery("")
    setSelectedCategory("")
    setLocation("")
    setPreferences(defaultPreferences)
    setSelectedItem(null)
    setSelectedTierIndex(0)
  }, [])

  if (!started) {
    return (
      <main className="min-h-dvh bg-background">
        <div className="absolute top-0 right-0 p-4 flex items-center gap-3 z-10">
          <SignedOut>
            <SignInButton>
              <button className="text-sm font-medium text-foreground/70 hover:text-foreground transition-colors">
                Sign in
              </button>
            </SignInButton>
            <SignUpButton>
              <button className="text-sm font-medium bg-foreground text-background rounded-full px-4 py-2 hover:opacity-90 transition-opacity">
                Sign up
              </button>
            </SignUpButton>
          </SignedOut>
          <SignedIn>
            <UserButton />
          </SignedIn>
        </div>
        <StepLanding onStart={() => setStarted(true)} />
      </main>
    )
  }

  const renderStep = () => {
    switch (step) {
      case 0:
        return (
          <StepWelcome
            query={query}
            selectedCategory={selectedCategory}
            onQueryChange={setQuery}
            onCategorySelect={setSelectedCategory}
            onContinue={goForward}
          />
        )
      case 1:
        return (
          <StepLocation
            location={location}
            onLocationChange={setLocation}
            onContinue={goForward}
            onBack={goBack}
          />
        )
      case 2:
        return (
          <StepPreferences
            preferences={preferences}
            onPreferencesChange={setPreferences}
            onContinue={goForward}
            onBack={goBack}
          />
        )
      case 3:
        return (
          <StepResults
            query={query}
            selectedCategory={selectedCategory}
            location={location}
            preferences={preferences}
            onSelectItem={handleSelectItem}
            onBack={goBack}
          />
        )
      case 4:
        if (!selectedItem) return null
        return (
          <StepDetail
            item={selectedItem}
            selectedTierIndex={selectedTierIndex}
            onSelectTier={setSelectedTierIndex}
            onOrder={goForward}
            onBack={goBack}
          />
        )
      case 5:
        if (!selectedItem) return null
        return (
          <StepPayment
            item={selectedItem}
            tierIndex={selectedTierIndex}
            location={location}
            onNext={goForward}
            onBack={goBack}
          />
        )
      case 6:
        if (!selectedItem) return null
        return (
          <StepCheckout
            item={selectedItem}
            tierIndex={selectedTierIndex}
            location={location}
            onComplete={handleCheckoutComplete}
            onError={handleCheckoutError}
            onBack={goBack}
          />
        )
      default:
        return null
    }
  }

  return (
    <main className="min-h-dvh bg-background">
      <div className="mx-auto flex min-h-dvh max-w-md flex-col px-4">
        <header className="flex items-center justify-between py-4">
          <button
            onClick={handleOrderAgain}
            className="font-serif text-xl tracking-tight text-foreground"
          >
            SeeFood
          </button>
          <div className="flex items-center gap-3">
            {step < 6 && (
              <span className="text-xs text-muted-foreground">
                AI-powered ordering
              </span>
            )}
            <SignedIn>
              <UserButton />
            </SignedIn>
            <SignedOut>
              <SignInButton>
                <button className="text-xs font-medium text-muted-foreground hover:text-foreground transition-colors">
                  Sign in
                </button>
              </SignInButton>
            </SignedOut>
          </div>
        </header>

        {step < 6 && !showConfirmation && (
          <StepIndicator currentStep={step} totalSteps={TOTAL_STEPS} />
        )}

        <div
          key={step}
          className={`flex-1 animate-in duration-300 ${
            direction === "forward"
              ? "fade-in-0 slide-in-from-right-4"
              : "fade-in-0 slide-in-from-left-4"
          }`}
        >
          {renderStep()}
        </div>
      </div>

      {selectedItem && (
        <StepConfirmation
          open={showConfirmation}
          item={selectedItem}
          tierPrice={selectedItem.costTiers[selectedTierIndex].price}
          orderResult={orderResult}
          onOrderAgain={handleOrderAgain}
        />
      )}
    </main>
  )
}
