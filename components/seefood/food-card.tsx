"use client"

import Image from "next/image"
import { Clock, Star } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import type { FoodItem } from "@/lib/mock-data"

interface FoodCardProps {
  item: FoodItem
  onClick: (item: FoodItem) => void
  borderless?: boolean
}

export function FoodCard({ item, onClick, borderless }: FoodCardProps) {
  return (
    <button
      onClick={() => onClick(item)}
      className={`flex gap-4 p-3 text-left transition-all active:scale-[0.98] w-full bg-card ${
        borderless
          ? "hover:bg-secondary/30"
          : "rounded-xl border border-border hover:shadow-md"
      }`}
    >
      <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-lg">
        <Image
          src={item.image}
          alt={item.dishName}
          fill
          className="object-cover"
          sizes="96px"
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
        <div>
          <p className="text-xs text-muted-foreground">{item.restaurant}</p>
          <h3 className="font-semibold text-foreground text-sm leading-tight truncate">
            {item.dishName}
          </h3>
        </div>
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">
            ${item.price.toFixed(2)}
          </span>
          <span className="flex items-center gap-1">
            <Clock className="size-3" />
            {item.deliveryTime} min
          </span>
          <span className="flex items-center gap-1">
            <Star className="size-3 fill-amber-400 text-amber-400" />
            {item.rating}
          </span>
        </div>
        {item.dietary.length > 0 && (
          <div className="flex gap-1 mt-1">
            {item.dietary.map((tag) => (
              <Badge
                key={tag}
                variant="secondary"
                className="text-[10px] px-1.5 py-0 h-4 font-normal"
              >
                {tag}
              </Badge>
            ))}
          </div>
        )}
      </div>
    </button>
  )
}
