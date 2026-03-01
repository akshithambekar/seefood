import type { FoodItem } from "@/lib/mock-data"
import type { Preferences } from "@/components/seefood/step-preferences"

/**
 * Builds a preference-aware opening sentence explaining why this item
 * was selected for the user. Combine with item.agentReasoning for
 * the full explanation.
 */
export function buildReason(item: FoodItem, preferences: Preferences): string {
  const { weights, dietary } = preferences
  const total = weights.price + weights.delivery + weights.rating

  // Active dietary requirements take precedence
  const activeDietary = Object.entries(dietary)
    .filter(([, v]) => v)
    .map(([k]) => {
      const labels: Record<string, string> = {
        vegan: "vegan",
        vegetarian: "vegetarian",
        halal: "halal",
        kosher: "kosher",
        glutenFree: "gluten-free",
      }
      return labels[k] || k
    })

  if (activeDietary.length > 0) {
    const label = activeDietary.join(" and ")
    if (item.rating >= 4.7) {
      return `Since eating ${label} is your priority, this ticks every box — and at ${item.rating} stars it's one of the best-rated options available.`
    }
    return `Since eating ${label} is your priority, this ${item.category} fits the bill and gets you food in ${item.deliveryTime} min.`
  }

  const priceShare = total > 0 ? weights.price / total : 1 / 3
  const deliveryShare = total > 0 ? weights.delivery / total : 1 / 3
  const ratingShare = total > 0 ? weights.rating / total : 1 / 3

  // Price-dominant (≥ 40 %)
  if (priceShare >= 0.4 && priceShare >= deliveryShare && priceShare >= ratingShare) {
    if (item.price <= 16) {
      return `Because you want something affordable, this ${item.category} at $${item.price.toFixed(2)} is one of the best-value options without cutting corners on quality.`
    }
    return `Because keeping costs reasonable matters to you, $${item.price.toFixed(2)} for a ${item.rating}-star ${item.category} is solid value for what you get.`
  }

  // Delivery-dominant
  if (deliveryShare >= 0.4 && deliveryShare >= priceShare && deliveryShare >= ratingShare) {
    if (item.deliveryTime <= 25) {
      return `Since you want food fast, this arrives in just ${item.deliveryTime} min — one of the quickest ${item.category} options near you.`
    }
    return `Since speed is your priority, ${item.deliveryTime}-minute delivery is among the faster ${item.category} options in your area.`
  }

  // Rating-dominant
  if (ratingShare >= 0.4 && ratingShare >= priceShare && ratingShare >= deliveryShare) {
    if (item.rating >= 4.8) {
      return `Since quality is your top priority, this ${item.rating}-star ${item.category} is one of the highest-rated picks near you.`
    }
    return `Since you want the best, this ${item.rating}-star ${item.category} ranks near the top for quality in your area.`
  }

  // Balanced
  return `A well-rounded match — $${item.price.toFixed(2)}, ${item.deliveryTime} min delivery, and ${item.rating} stars all line up with your preferences.`
}
