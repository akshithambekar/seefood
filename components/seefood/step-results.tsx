"use client"

import { useState, useEffect, useMemo, useRef } from "react"
import { ArrowLeft, SlidersHorizontal, X, Check, RotateCcw, Bot } from "lucide-react"
import { Spinner } from "@/components/ui/spinner"
import { Slider } from "@/components/ui/slider"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { FoodCard } from "@/components/seefood/food-card"
import { CategoryChip } from "@/components/seefood/category-chip"
import type { FoodItem } from "@/lib/mock-data"
import { foodItems as mockFoodItems, categories } from "@/lib/mock-data"
import type { Preferences } from "@/components/seefood/step-preferences"
import { buildReason } from "@/lib/reason-builder"
import { YoutubeModal, YoutubeModalToggle } from "@/components/seefood/youtube-modal"

const PLATFORMS = ["doordash", "ubereats", "grubhub"] as const
const PLATFORM_LABELS: Record<string, string> = {
  doordash: "DoorDash",
  ubereats: "Uber Eats",
  grubhub: "Grubhub",
}

interface StepResultsProps {
  query: string
  selectedCategory: string
  location: string
  preferences: Preferences
  onSelectItem: (item: FoodItem) => void
  onBack: () => void
  cachedResults?: { items: FoodItem[]; usedLiveData: boolean } | null
  onCacheResults?: (cache: { items: FoodItem[]; usedLiveData: boolean }) => void
  onRetrySearch?: () => void
}

function computeScore(item: FoodItem, prefs: Preferences): number {
  const totalWeight =
    prefs.weights.price + prefs.weights.delivery + prefs.weights.rating
  if (totalWeight === 0) return 0

  const priceScore = 1 - item.price / 70
  const deliveryScore = 1 - item.deliveryTime / 60
  const ratingScore = item.rating / 5

  return (
    (priceScore * prefs.weights.price +
      deliveryScore * prefs.weights.delivery +
      ratingScore * prefs.weights.rating) /
    totalWeight
  )
}

export function StepResults({
  query,
  selectedCategory,
  location,
  preferences,
  onSelectItem,
  onBack,
  cachedResults,
  onCacheResults,
  onRetrySearch,
}: StepResultsProps) {
  // Snapshot cachedResults at mount so the effect dependency stays stable
  const initialCache = useRef(cachedResults ?? null)

  const [isSearching, setIsSearching] = useState(!initialCache.current)
  const [showFilters, setShowFilters] = useState(false)
  const [maxPrice, setMaxPrice] = useState(preferences.maxPrice)
  const [maxDelivery, setMaxDelivery] = useState(preferences.maxDelivery)
  const [minRating, setMinRating] = useState(preferences.minRating)
  const [filterCategory, setFilterCategory] = useState(selectedCategory)
  const [liveItems, setLiveItems] = useState<FoodItem[]>(initialCache.current?.items ?? [])
  const [usedLiveData, setUsedLiveData] = useState(initialCache.current?.usedLiveData ?? false)
  const [agentProgress, setAgentProgress] = useState<Record<string, number>>({})
  const [traceLines, setTraceLines] = useState<{ agent: string; message: string }[]>([])
  const [videoOpen, setVideoOpen] = useState(false)

  useEffect(() => {
    // Skip fetch if we have cached results from a previous search
    if (initialCache.current) return

    const cuisine = selectedCategory || query || "popular"
    const controller = new AbortController()

    setIsSearching(true)
    setAgentProgress({})
    setUsedLiveData(false)
    setLiveItems([])
    setTraceLines([])

    fetch("/api/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ location, cuisine }),
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok || !res.body) throw new Error("Search failed")

        const reader = res.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ""
        let finalItems: FoodItem[] = []
        let finalUsedLive = false

        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split("\n")
          buffer = lines.pop() ?? ""

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue
            try {
              const event = JSON.parse(line.slice(6)) as {
                type: "progress" | "done" | "error" | "trace" | "partial" | "platform_error"
                agent?: string
                count?: number
                items?: FoodItem[]
                fallback?: boolean
                message?: string
                platform?: string
              }
              if (event.type === "trace" && event.agent && event.message) {
                setTraceLines((prev) => [
                  ...prev.slice(-19),
                  { agent: event.agent!, message: event.message! },
                ])
              } else if (event.type === "progress" && event.agent !== undefined) {
                setAgentProgress((prev) => ({
                  ...prev,
                  [event.agent!]: event.count ?? 0,
                }))
              } else if (event.type === "partial" && Array.isArray(event.items)) {
                // Platform finished — add its items immediately
                finalItems = [...finalItems, ...event.items]
                finalUsedLive = true
                setLiveItems([...finalItems])
                setUsedLiveData(true)
                if (event.platform) {
                  setAgentProgress((prev) => ({
                    ...prev,
                    [event.platform!]: event.items!.length,
                  }))
                }
              } else if (event.type === "done") {
                // All platforms finished — merge any remaining items from the full result
                const extra = Array.isArray(event.items) ? event.items : []
                if (extra.length > 0) {
                  finalItems = [...finalItems, ...extra]
                  setLiveItems([...finalItems])
                }
                finalUsedLive = finalUsedLive || !event.fallback
                setIsSearching(false)
                onCacheResults?.({ items: finalItems, usedLiveData: finalUsedLive })
              } else if (event.type === "error") {
                setIsSearching(false)
              }
            } catch {
              // skip malformed events
            }
          }
        }

        // safety net — ensure we exit loading state if stream closes without a done event
        setIsSearching(false)
      })
      .catch((err) => {
        if (err?.name === "AbortError") return
        console.error("Live search failed, using mock data:", err)
        setIsSearching(false)
      })

    return () => controller.abort()
  }, [location, selectedCategory, query]) // eslint-disable-line react-hooks/exhaustive-deps

  const sourceItems = usedLiveData ? liveItems : mockFoodItems

  const filteredAndScoredItems = useMemo(() => {
    const activeDietary = Object.entries(preferences.dietary)
      .filter(([, v]) => v)
      .map(([k]) => {
        const map: Record<string, string> = {
          vegan: "Vegan",
          vegetarian: "Vegetarian",
          halal: "Halal",
          kosher: "Kosher",
          glutenFree: "Gluten-Free",
        }
        return map[k] || k
      })

    return sourceItems
      .filter((item) => {
        if (item.price > maxPrice) return false
        if (item.deliveryTime > maxDelivery) return false
        if (item.rating < minRating) return false
        if (filterCategory && item.category !== filterCategory) return false
        if (
          activeDietary.length > 0 &&
          !activeDietary.every((d) => item.dietary.includes(d))
        )
          return false
        if (query && !usedLiveData) {
          const q = query.toLowerCase()
          return (
            item.dishName.toLowerCase().includes(q) ||
            item.restaurant.toLowerCase().includes(q) ||
            item.category.toLowerCase().includes(q)
          )
        }
        return true
      })
      .map((item) => ({
        ...item,
        score: computeScore(item, preferences),
      }))
      .sort((a, b) => b.score - a.score)
  }, [sourceItems, maxPrice, maxDelivery, minRating, filterCategory, query, preferences, usedLiveData])

  const completedCount = Object.keys(agentProgress).length
  const totalPlatforms = PLATFORMS.length

  // Agent progress loading screen — only shown while no items have arrived yet
  if (isSearching && liveItems.length === 0) {
    return (
      <>
      <YoutubeModal open={videoOpen} onOpenChange={setVideoOpen} />
      <div className="flex flex-col items-center gap-6 px-1 py-16">
        <div className="flex flex-col items-center gap-2 text-center">
          <Spinner className="size-8 text-foreground" />
          <h2 className="text-lg font-bold tracking-tight text-foreground">
            Agents at work
          </h2>
          <p className="text-xs text-muted-foreground">
            Scraping live results from 3 platforms
          </p>
        </div>

        <YoutubeModalToggle onClick={() => setVideoOpen(true)} />

        <div className="flex w-full flex-col gap-2">
          {PLATFORMS.map((platform) => {
            const done = platform in agentProgress
            const count = agentProgress[platform]
            return (
              <Card
                key={platform}
                className={`py-0 shadow-none transition-all duration-500 ${
                  done
                    ? "border-foreground/20 bg-secondary"
                    : "opacity-60"
                }`}
              >
                <CardContent className="flex items-center gap-3 p-3.5">
                  <div className="size-5 shrink-0">
                    {done ? (
                      <div className="flex size-5 items-center justify-center rounded-full bg-primary animate-in zoom-in-50 duration-200">
                        <Check className="size-3 text-primary-foreground" />
                      </div>
                    ) : (
                      <Spinner className="size-4 text-muted-foreground" />
                    )}
                  </div>
                  <span className="text-sm font-medium text-foreground">
                    {PLATFORM_LABELS[platform]}
                  </span>
                  {done && (
                    <span className="ml-auto text-xs text-muted-foreground">
                      {count} {count === 1 ? "restaurant" : "restaurants"}
                    </span>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>

        <div className="flex w-full flex-col gap-2">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{completedCount} / {totalPlatforms} agents done</span>
            <span>{Math.round((completedCount / totalPlatforms) * 100)}%</span>
          </div>
          <Progress value={(completedCount / totalPlatforms) * 100} className="h-1" />
        </div>

        {traceLines.length > 0 && (
          <Card className="w-full py-0 shadow-none overflow-hidden">
            <div className="flex items-center gap-2 border-b border-border px-3 py-2">
              <div className="flex gap-1">
                <div className="size-2 rounded-full bg-muted-foreground/30" />
                <div className="size-2 rounded-full bg-muted-foreground/30" />
                <div className="size-2 rounded-full bg-muted-foreground/30" />
              </div>
              <span className="text-[10px] text-muted-foreground font-medium tracking-wide uppercase">
                Agent reasoning
              </span>
            </div>
            <CardContent className="flex flex-col gap-0.5 p-2.5 font-mono text-[11px] leading-relaxed">
              {traceLines.slice(-8).map((line, i) => (
                <div key={i} className="flex gap-2 min-w-0">
                  <span className="shrink-0 w-16 truncate text-muted-foreground/60">
                    {PLATFORM_LABELS[line.agent] ?? line.agent}
                  </span>
                  <span className="text-foreground/75 truncate">{line.message}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
      </>
    )
  }

  const pendingPlatforms = PLATFORMS.filter((p) => !(p in agentProgress))

  // Results
  return (
    <>
    <div className="flex flex-col gap-4 px-1">
      {/* Inline loading banner while remaining platforms are still running */}
      {isSearching && pendingPlatforms.length > 0 && (
        <div className="flex items-center gap-2 rounded-lg border border-border bg-secondary/50 px-3 py-2 text-xs text-muted-foreground">
          <Spinner className="size-3 shrink-0" />
          <span>
            Still searching {pendingPlatforms.map((p) => PLATFORM_LABELS[p]).join(", ")}…
          </span>
        </div>
      )}
      <div className="flex flex-col gap-2 pt-4">
        <Button
          variant="ghost"
          size="sm"
          onClick={onBack}
          className="-ml-2 mb-1 gap-1.5 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Back
        </Button>
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {filteredAndScoredItems.length} results found
          </h1>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowFilters(!showFilters)}
            className="rounded-lg gap-1.5"
          >
            <SlidersHorizontal className="size-3.5" />
            Refine
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          {usedLiveData
            ? "Live results from delivery platforms \u00b7 sorted by weighted score"
            : "Using sample data \u00b7 sorted by weighted score"}
        </p>
      </div>

      {showFilters && (
        <Card className="py-0 shadow-none animate-in fade-in-0 slide-in-from-top-2 duration-200">
          <CardContent className="flex flex-col gap-5 p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-foreground">
                Refine Results
              </p>
              <Button
                variant="ghost"
                size="icon"
                className="size-7"
                onClick={() => setShowFilters(false)}
              >
                <X className="size-4" />
              </Button>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs text-muted-foreground">
                  Max Price
                </Label>
                <span className="text-xs font-semibold text-foreground">
                  ${maxPrice}
                </span>
              </div>
              <Slider
                value={[maxPrice]}
                onValueChange={([v]) => setMaxPrice(v)}
                min={5}
                max={70}
                step={5}
              />
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs text-muted-foreground">
                  Max Delivery Time
                </Label>
                <span className="text-xs font-semibold text-foreground">
                  {maxDelivery} min
                </span>
              </div>
              <Slider
                value={[maxDelivery]}
                onValueChange={([v]) => setMaxDelivery(v)}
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
                <span className="text-xs font-semibold text-foreground">
                  {minRating > 0 ? `${minRating}+` : "Any"}
                </span>
              </div>
              <Slider
                value={[minRating]}
                onValueChange={([v]) => setMinRating(v)}
                min={0}
                max={5}
                step={0.5}
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label className="text-xs text-muted-foreground">
                Category
              </Label>
            <div className="flex flex-wrap gap-1.5">
              <CategoryChip
                label="All"
                selected={filterCategory === ""}
                onClick={() => setFilterCategory("")}
              />
              {categories.map((cat) => (
                <CategoryChip
                  key={cat.id}
                  label={cat.name}
                  selected={filterCategory === cat.id}
                  onClick={() =>
                    setFilterCategory(
                      filterCategory === cat.id ? "" : cat.id
                    )
                  }
                />
              ))}
            </div>
          </div>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-col gap-3 pb-4">
        {filteredAndScoredItems.map((item, index) => (
          <div key={item.id} className="relative flex flex-col rounded-xl overflow-hidden border border-border shadow-sm">
            {index === 0 && (
              <Badge className="absolute -top-1 -left-1 z-10 text-[10px] font-bold uppercase tracking-wider">
                Best match
              </Badge>
            )}
            <FoodCard item={item} onClick={onSelectItem} borderless />
            <div className="flex gap-2 border-t border-border/60 bg-secondary/40 px-3 py-2.5">
              <Bot className="size-3 shrink-0 mt-[3px] text-muted-foreground/60" />
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                <span className="font-medium text-foreground/80">{buildReason(item, preferences)}</span>
                {" "}{item.agentReasoning}
              </p>
            </div>
          </div>
        ))}
        {filteredAndScoredItems.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 gap-2">
            <p className="text-sm text-muted-foreground">
              No results match your filters.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setMaxPrice(preferences.maxPrice)
                setMaxDelivery(preferences.maxDelivery)
                setMinRating(preferences.minRating)
                setFilterCategory("")
              }}
            >
              Reset filters
            </Button>
          </div>
        )}

        {onRetrySearch && (
          <div className="flex justify-center pt-2 pb-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={onRetrySearch}
              className="gap-2 text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="size-3.5" />
              Search again
            </Button>
          </div>
        )}
      </div>
    </div>
    </>
  )
}
