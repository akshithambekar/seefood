"use client"

import { Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { CategoryChip } from "@/components/seefood/category-chip"
import { categories } from "@/lib/mock-data"

interface StepWelcomeProps {
  query: string
  selectedCategory: string
  onQueryChange: (query: string) => void
  onCategorySelect: (category: string) => void
  onContinue: () => void
}

export function StepWelcome({
  query,
  selectedCategory,
  onQueryChange,
  onCategorySelect,
  onContinue,
}: StepWelcomeProps) {
  const canContinue = query.trim().length > 0 || selectedCategory.length > 0

  return (
    <div className="flex flex-col gap-8 px-1">
      <div className="flex flex-col gap-2 pt-8">
        <h1 className="text-4xl font-bold tracking-tight text-foreground text-balance">
          What do you want to eat?
        </h1>
        <p className="text-muted-foreground text-base leading-relaxed">
          Your AI agent will find the best option, order it, and pay &mdash; all
          automatically.
        </p>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        <Input
          placeholder="Search for a dish or cuisine..."
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          className="h-12 pl-10 text-base rounded-xl"
        />
      </div>

      <div className="flex flex-col gap-3">
        <p className="text-sm font-medium text-muted-foreground">
          Or pick a category
        </p>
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
      </div>

      <Button
        onClick={onContinue}
        disabled={!canContinue}
        className="h-12 rounded-xl text-base font-semibold w-full"
      >
        Continue
      </Button>
    </div>
  )
}
