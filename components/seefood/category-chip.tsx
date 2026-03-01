"use client"

import { cn } from "@/lib/utils"

interface CategoryChipProps {
  label: string
  selected: boolean
  onClick: () => void
}

export function CategoryChip({ label, selected, onClick }: CategoryChipProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-all",
        selected
          ? "bg-primary text-primary-foreground border-primary"
          : "bg-card text-foreground border-border hover:bg-secondary"
      )}
    >
      {label}
    </button>
  )
}
