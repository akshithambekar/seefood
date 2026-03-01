import { NextResponse } from "next/server"
import { execFile } from "child_process"
import path from "path"
import type { FoodItem, CostTier } from "@/lib/mock-data"

interface MenuItem {
  name: string
  price: string | null
  description: string | null
}

interface Restaurant {
  name: string
  rating: number | null
  review_count: number | null
  price_range: string | null
  cuisine: string | null
  delivery_time_minutes: number | null
  delivery_fee: string | null
  address: string | null
  badges: string[]
  top_items: MenuItem[]
}

interface PlatformResult {
  platform: string
  location: string
  cuisine_searched: string
  restaurants: Restaurant[]
}

interface SearchOutput {
  location: string
  cuisine_searched: string
  results_by_platform: Record<string, PlatformResult>
}

const CUISINE_IMAGE_MAP: Record<string, string> = {
  pizza: "/images/food-pizza.jpg",
  sushi: "/images/food-sushi.jpg",
  japanese: "/images/food-sushi.jpg",
  burger: "/images/food-burger.jpg",
  burgers: "/images/food-burger.jpg",
  american: "/images/food-burger.jpg",
  thai: "/images/food-thai.jpg",
  indian: "/images/food-curry.jpg",
  curry: "/images/food-curry.jpg",
  mexican: "/images/food-tacos.jpg",
  tacos: "/images/food-tacos.jpg",
  ramen: "/images/food-ramen.jpg",
  noodles: "/images/food-ramen.jpg",
  pasta: "/images/food-pasta.jpg",
  italian: "/images/food-pasta.jpg",
  poke: "/images/food-poke.jpg",
  hawaiian: "/images/food-poke.jpg",
  salad: "/images/food-salad.jpg",
  healthy: "/images/food-salad.jpg",
  vegan: "/images/food-salad.jpg",
}

function pickImage(cuisine: string | null, dishName: string): string {
  const terms = `${cuisine ?? ""} ${dishName}`.toLowerCase()
  for (const [keyword, img] of Object.entries(CUISINE_IMAGE_MAP)) {
    if (terms.includes(keyword)) return img
  }
  return "/placeholder.jpg"
}

function parsePrice(priceStr: string | null): number {
  if (!priceStr) return 15.0
  const match = priceStr.match(/[\d.]+/)
  return match ? parseFloat(match[0]) : 15.0
}

function buildCostTiers(basePrice: number, dishName: string): CostTier[] {
  return [
    { name: "Regular", price: basePrice, description: dishName },
    { name: "Large", price: +(basePrice * 1.4).toFixed(2), description: `${dishName} — larger portion` },
    { name: "Combo", price: +(basePrice * 1.8).toFixed(2), description: `${dishName} + side + drink` },
  ]
}

function mapCategory(cuisine: string | null, searched: string): string {
  const term = (cuisine ?? searched).toLowerCase()
  for (const cat of ["pizza", "sushi", "burgers", "thai", "indian", "mexican", "ramen", "pasta", "poke", "healthy"]) {
    if (term.includes(cat)) return cat
  }
  return searched.toLowerCase()
}

function transformToFoodItems(data: SearchOutput): FoodItem[] {
  const items: FoodItem[] = []
  let idCounter = 1

  for (const [platform, platformResult] of Object.entries(data.results_by_platform)) {
    for (const restaurant of platformResult.restaurants) {
      if (restaurant.top_items.length === 0) {
        const price = 15.0
        items.push({
          id: String(idCounter++),
          restaurant: restaurant.name,
          dishName: `${restaurant.cuisine ?? platformResult.cuisine_searched} Special`,
          description: `Popular dish from ${restaurant.name}. ${restaurant.badges.length > 0 ? restaurant.badges.join(", ") + "." : ""}`,
          price,
          deliveryTime: restaurant.delivery_time_minutes ?? 30,
          rating: restaurant.rating ?? 4.0,
          reviewCount: restaurant.review_count ?? 0,
          dietary: [],
          category: mapCategory(restaurant.cuisine, platformResult.cuisine_searched),
          image: pickImage(restaurant.cuisine, restaurant.name),
          agentReasoning: buildReasoning(restaurant, platform),
          platform: platform as FoodItem["platform"],
          costTiers: buildCostTiers(price, `${restaurant.cuisine ?? platformResult.cuisine_searched} Special`),
        })
        continue
      }

      for (const menuItem of restaurant.top_items) {
        const price = parsePrice(menuItem.price)
        items.push({
          id: String(idCounter++),
          restaurant: restaurant.name,
          dishName: menuItem.name,
          description: menuItem.description ?? `From ${restaurant.name}`,
          price,
          deliveryTime: restaurant.delivery_time_minutes ?? 30,
          rating: restaurant.rating ?? 4.0,
          reviewCount: restaurant.review_count ?? 0,
          dietary: [],
          category: mapCategory(restaurant.cuisine, platformResult.cuisine_searched),
          image: pickImage(restaurant.cuisine, menuItem.name),
          agentReasoning: buildReasoning(restaurant, platform),
          platform: platform as FoodItem["platform"],
          costTiers: buildCostTiers(price, menuItem.name),
        })
      }
    }
  }

  return items
}

function buildReasoning(restaurant: Restaurant, platform: string): string {
  const parts: string[] = []
  if (restaurant.rating) parts.push(`Rated ${restaurant.rating}/5`)
  if (restaurant.review_count) parts.push(`with ${restaurant.review_count} reviews`)
  parts.push(`on ${platform.charAt(0).toUpperCase() + platform.slice(1)}`)
  if (restaurant.delivery_fee) parts.push(`Delivery fee: ${restaurant.delivery_fee}.`)
  if (restaurant.badges.length > 0) parts.push(`Badges: ${restaurant.badges.join(", ")}.`)
  if (restaurant.price_range) parts.push(`Price range: ${restaurant.price_range}.`)
  return parts.join(". ").replace(/\.\./g, ".")
}

function runPythonSearch(location: string, cuisine: string, platforms: string[], maxResults: number): Promise<SearchOutput> {
  return new Promise((resolve, reject) => {
    const scriptPath = path.join(process.cwd(), "agents", "search_api.py")
    const args = [
      scriptPath,
      "--location", location,
      "--cuisine", cuisine,
      "--platforms", ...platforms,
      "--max-results", String(maxResults),
    ]

    const env = {
      ...process.env,
      BROWSER_USE_API_KEY: process.env.BROWSER_USE_API_KEY ?? "",
      BROWSER_USE_MODEL: process.env.BROWSER_USE_MODEL ?? "bu-1-0",
    }

    execFile("python3", args, { cwd: path.join(process.cwd(), "agents"), env, timeout: 300_000 }, (error, stdout, stderr) => {
      if (stderr) console.error("[search agents stderr]", stderr)
      if (error) {
        reject(new Error(`Python search failed: ${error.message}`))
        return
      }
      try {
        const data = JSON.parse(stdout.trim()) as SearchOutput
        resolve(data)
      } catch {
        reject(new Error(`Failed to parse agent output: ${stdout.slice(0, 200)}`))
      }
    })
  })
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as {
      location: string
      cuisine: string
      platforms?: string[]
      maxResults?: number
    }

    if (!body.location || !body.cuisine) {
      return NextResponse.json(
        { error: "Missing required fields: location, cuisine" },
        { status: 400 }
      )
    }

    const platforms = (body.platforms ?? ["doordash", "ubereats", "grubhub"]).filter(
      (p) => ["doordash", "ubereats", "grubhub"].includes(p)
    )

    const data = await runPythonSearch(body.location, body.cuisine, platforms, body.maxResults ?? 3)
    const foodItems = transformToFoodItems(data)

    return NextResponse.json({ items: foodItems })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Search failed"
    console.error("[/api/search]", message)
    return NextResponse.json({ error: message, items: [] }, { status: 500 })
  }
}
