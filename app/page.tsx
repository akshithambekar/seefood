"use client"

import { useState, useCallback, useEffect, useRef } from "react"
import {
  SignInButton,
  SignUpButton,
  SignedIn,
  SignedOut,
  UserButton,
  useUser,
} from "@clerk/nextjs"
import { Spinner } from "@/components/ui/spinner"
import { StepLanding } from "@/components/seefood/step-landing"
import { StepIndicator } from "@/components/seefood/step-indicator"
import { StepHome } from "@/components/seefood/step-home"
import { StepWelcome } from "@/components/seefood/step-welcome"
import { StepLocation } from "@/components/seefood/step-location"
import {
  StepPreferences,
  defaultPreferences,
  parsePreferencesFromProfile,
} from "@/components/seefood/step-preferences"
import type { Preferences } from "@/components/seefood/step-preferences"
import { StepResults } from "@/components/seefood/step-results"
import { StepDetail } from "@/components/seefood/step-detail"
import { StepPayment } from "@/components/seefood/step-payment"
import { StepCheckout } from "@/components/seefood/step-checkout"
import { StepConfirmation } from "@/components/seefood/step-confirmation"
import { AgentMonitorModal } from "@/components/seefood/agent-monitor-modal"
import type { FoodItem } from "@/lib/mock-data"
import type { OrderResult } from "@/lib/order-execution/types"

const CLOUD_AGENTS_ENABLED = process.env.NEXT_PUBLIC_CLOUD_AGENTS_ENABLED === "true"

// ---------------------------------------------------------------------------
// New user flow:      0 Welcome → 1 Location → 2 Preferences → 3 Results → 4 Detail → 5 Checkout
// Returning user flow: 0 Home → 1 Results → 2 Detail → 3 Checkout
// ---------------------------------------------------------------------------

const ONBOARDING_STEPS = 5

function saveMemory(
  type: "preferences" | "order" | "location",
  content: string,
  customId?: string
) {
  fetch("/api/memory", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type, content, customId }),
  }).catch((err) => console.error("[memory] save failed:", err))
}

function buildPreferencesContent(prefs: Preferences): string {
  const dietaryActive = Object.entries(prefs.dietary)
    .filter(([, v]) => v)
    .map(([k]) => k)
  return [
    `User set food delivery preferences:`,
    `Maximum price: $${prefs.maxPrice}`,
    `Maximum delivery time: ${prefs.maxDelivery} minutes`,
    `Minimum rating: ${prefs.minRating} stars`,
    `Price importance: ${prefs.weights.price}/100`,
    `Delivery time importance: ${prefs.weights.delivery}/100`,
    `Rating importance: ${prefs.weights.rating}/100`,
    dietaryActive.length > 0
      ? `Dietary preferences: ${dietaryActive.join(", ")}`
      : `No dietary restrictions`,
  ].join("\n")
}

function parseLocationFromProfile(facts: string[]): string | null {
  for (const fact of facts) {
    const m = fact.match(
      /(?:deliver(?:y|s?\s+to)|address)[:\s]+(.+)/i
    )
    if (m) {
      const loc = m[1].trim()
      if (loc.length > 3) return loc
    }
  }
  return null
}

export default function Home() {
  const { isSignedIn, user } = useUser()

  const [started, setStarted] = useState(false)
  const [step, setStep] = useState(0)
  const [isReturningUser, setIsReturningUser] = useState(false)

  const [query, setQuery] = useState("")
  const [selectedCategory, setSelectedCategory] = useState("")
  const [location, setLocation] = useState("")
  const [preferences, setPreferences] = useState<Preferences>(defaultPreferences)
  const [savedPayment, setSavedPayment] = useState<string | null>(null)

  const [selectedItem, setSelectedItem] = useState<FoodItem | null>(null)
  const [selectedTierIndex, setSelectedTierIndex] = useState(0)
  const [showConfirmation, setShowConfirmation] = useState(false)
  const [direction, setDirection] = useState<"forward" | "back">("forward")
  const [orderResult, setOrderResult] = useState<OrderResult | null>(null)

  const [searchCache, setSearchCache] = useState<{ items: FoodItem[]; usedLiveData: boolean } | null>(null)
  const [agentMonitorOpen, setAgentMonitorOpen] = useState(false)

  const [memoryLoaded, setMemoryLoaded] = useState(false)
  const memoryFetched = useRef(false)

  // ---- Load memory profile on mount ----
  useEffect(() => {
    if (!isSignedIn) {
      setMemoryLoaded(true)
      return
    }
    if (memoryFetched.current) return
    memoryFetched.current = true

    fetch("/api/memory")
      .then((res) => res.json())
      .then(
        (data: {
          profile: { static: string[]; dynamic: string[] } | null
        }) => {
          if (!data.profile) return
          const allFacts = [
            ...(data.profile.static ?? []),
            ...(data.profile.dynamic ?? []),
          ]
          if (allFacts.length === 0) return

          setIsReturningUser(true)

          const parsed = parsePreferencesFromProfile(allFacts)
          if (parsed) setPreferences(parsed)

          const loc = parseLocationFromProfile(allFacts)
          if (loc) setLocation(loc)

          const paymentFact = allFacts.find((f) =>
            /payment|card|pay\s+with/i.test(f)
          )
          if (paymentFact) setSavedPayment(paymentFact)
        }
      )
      .catch((err) => console.error("[memory] load failed:", err))
      .finally(() => setMemoryLoaded(true))
  }, [isSignedIn])

  // ---- Navigation helpers ----
  const goForward = useCallback(() => {
    setDirection("forward")
    setStep((s) => s + 1)
  }, [])

  const goBack = useCallback(() => {
    setDirection("back")
    setStep((s) => s - 1)
  }, [])

  // ---- Item selection ----
  const handleSelectItem = useCallback(
    (item: FoodItem) => {
      setSelectedItem(item)
      setSelectedTierIndex(0)
      goForward()
    },
    [goForward]
  )

  // ---- Retry search → clear cache and return to step 0 ----
  const handleRetrySearch = useCallback(() => {
    setSearchCache(null)
    setQuery("")
    setSelectedCategory("")
    setDirection("back")
    setStep(0)
  }, [])

  // ---- Auto-open agent monitor when entering checkout (cloud mode only) ----
  // Checkout is step 3 for returning users, step 6 for new users
  const isOnCheckout = isReturningUser ? step === 3 : step === 6
  useEffect(() => {
    if (CLOUD_AGENTS_ENABLED && isOnCheckout) setAgentMonitorOpen(true)
  }, [isOnCheckout])

  // ---- Checkout complete → save order to memory ----
  const handleCheckoutComplete = useCallback(
    (result: OrderResult) => {
      setSearchCache(null)
      setOrderResult(result)
      setShowConfirmation(true)

      if (isSignedIn && selectedItem) {
        const tier = selectedItem.costTiers[selectedTierIndex]
        const content = [
          `User placed a food delivery order:`,
          `Dish: ${selectedItem.dishName} (${tier.name} tier)`,
          `Restaurant: ${selectedItem.restaurant}`,
          `Platform: ${selectedItem.platform}`,
          `Price paid: $${result.confirmed_total ?? tier.price}`,
          `Delivery time: ${result.estimated_delivery_minutes ?? selectedItem.deliveryTime} minutes`,
          `Delivery address: ${location}`,
          `Category: ${selectedItem.category}`,
          `Payment method: Saved card`,
          result.order_id ? `Order ID: ${result.order_id}` : "",
        ]
          .filter(Boolean)
          .join("\n")
        saveMemory("order", content)

        setIsReturningUser(true)
      }
    },
    [isSignedIn, selectedItem, selectedTierIndex, location]
  )

  const handleCheckoutError = useCallback((_error: string) => {}, [])

  // ---- Order Again → reset to home / landing ----
  const handleOrderAgain = useCallback(() => {
    setSearchCache(null)
    setShowConfirmation(false)
    setOrderResult(null)
    setStep(0)
    setQuery("")
    setSelectedCategory("")
    setSelectedItem(null)
    setSelectedTierIndex(0)
    if (!isReturningUser) {
      setStarted(false)
      setLocation("")
      setPreferences(defaultPreferences)
    }
  }, [isReturningUser])

  // ---- Save helpers called at step transitions ----
  const saveLocationToMemory = useCallback(
    (loc: string) => {
      if (isSignedIn) {
        saveMemory(
          "location",
          `User's delivery address: ${loc}`,
          `location_${user?.id}`
        )
      }
    },
    [isSignedIn, user?.id]
  )

  const savePrefsToMemory = useCallback(
    (prefs: Preferences) => {
      if (isSignedIn) {
        saveMemory("preferences", buildPreferencesContent(prefs), `prefs_${user?.id}`)
      }
    },
    [isSignedIn, user?.id]
  )

  // ================================================================
  // RENDER
  // ================================================================

  // --- Loading state while checking memory (signed-in users only) ---
  if (!started && isSignedIn && !memoryLoaded) {
    return (
      <main className="min-h-dvh bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <h1 className="font-serif text-5xl tracking-tight text-foreground">
            SeeFood
          </h1>
          <Spinner className="size-5 text-muted-foreground" />
        </div>
      </main>
    )
  }

  // --- Landing page (new / unauthenticated users) ---
  if (!started) {
    return (
      <main className="min-h-dvh bg-background">
        <header className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-5 py-4">
          <div className="flex items-center gap-2">
            <img
              src="/images/logo-hotdog.png"
              alt="SeeFood"
              className="size-8 object-contain"
              draggable={false}
            />
            <span className="font-serif text-lg tracking-tight text-foreground">
              SeeFood
            </span>
          </div>
          <div className="flex items-center gap-3">
            <SignedOut>
              <SignInButton>
                <button className="text-sm font-medium text-foreground/70 hover:text-foreground transition-colors">
                  Sign in
                </button>
              </SignInButton>
              <SignUpButton>
                <button className="text-sm font-medium bg-primary text-primary-foreground rounded-full px-4 py-2 hover:opacity-90 transition-opacity">
                  Sign up
                </button>
              </SignUpButton>
            </SignedOut>
            <SignedIn>
              <UserButton />
            </SignedIn>
          </div>
        </header>
        <StepLanding onStart={() => setStarted(true)} />
      </main>
    )
  }

  // --- Determine which step component to show ---
  const checkoutStep = isReturningUser ? 3 : 5

  const renderStep = () => {
    if (isReturningUser) {
      // Returning flow: 0 Home → 1 Results → 2 Detail → 3 Checkout
      switch (step) {
        case 0:
          return (
            <StepHome
              userName={user?.firstName || ""}
              query={query}
              selectedCategory={selectedCategory}
              location={location}
              preferences={preferences}
              savedPayment={savedPayment}
              onQueryChange={setQuery}
              onCategorySelect={setSelectedCategory}
              onLocationChange={setLocation}
              onPreferencesChange={setPreferences}
              onContinue={() => {
                saveLocationToMemory(location)
                savePrefsToMemory(preferences)
                goForward()
              }}
            />
          )
        case 1:
          return (
            <StepResults
              query={query}
              selectedCategory={selectedCategory}
              location={location}
              preferences={preferences}
              onSelectItem={handleSelectItem}
              onBack={goBack}
              cachedResults={searchCache}
              onCacheResults={setSearchCache}
              onRetrySearch={handleRetrySearch}
            />
          )
        case 2:
          if (!selectedItem) return null
          return (
            <StepDetail
              item={selectedItem}
              selectedTierIndex={selectedTierIndex}
              onSelectTier={setSelectedTierIndex}
              onOrder={goForward}
              onBack={goBack}
              preferences={preferences}
            />
          )
        case 3:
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

    // New-user flow: 0 Welcome → 1 Location → 2 Preferences → 3 Results → 4 Detail → 5 Checkout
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
            onContinue={() => {
              saveLocationToMemory(location)
              goForward()
            }}
            onBack={goBack}
          />
        )
      case 2:
        return (
          <StepPreferences
            preferences={preferences}
            onPreferencesChange={setPreferences}
            onContinue={() => {
              savePrefsToMemory(preferences)
              goForward()
            }}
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
            cachedResults={searchCache}
            onCacheResults={setSearchCache}
            onRetrySearch={handleRetrySearch}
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
            preferences={preferences}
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
            {step < checkoutStep && (
              <span className="text-xs text-muted-foreground">
                AI-powered ordering
              </span>
            )}
            {CLOUD_AGENTS_ENABLED && isSignedIn && !agentMonitorOpen && (
              <button
                onClick={() => setAgentMonitorOpen(true)}
                className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                title="View active agents"
              >
                <span className="relative flex size-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                  <span className="relative inline-flex rounded-full size-2 bg-green-500" />
                </span>
                Agents
              </button>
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

        {!isReturningUser && step < 5 && !showConfirmation && (
          <StepIndicator currentStep={step} totalSteps={ONBOARDING_STEPS} />
        )}

        <div
          key={`${isReturningUser ? "r" : "n"}-${step}`}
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

      {CLOUD_AGENTS_ENABLED && isSignedIn && (
        <AgentMonitorModal
          open={agentMonitorOpen}
          onClose={() => setAgentMonitorOpen(false)}
          onActiveChange={(hasActive) => {
            if (hasActive) setAgentMonitorOpen(true)
          }}
        />
      )}
    </main>
  )
}
