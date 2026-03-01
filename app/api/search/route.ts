import { spawn } from "child_process"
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
  errors_by_platform?: Record<string, string>
}

const CUISINE_IMAGE_MAP: Record<string, string> = {
  // Pizza
  pizza: "/images/food-pizza.jpg",
  // Sushi / Japanese
  sushi: "/images/food-sushi.jpg",
  japanese: "/images/food-sushi.jpg",
  // Burgers / American
  burger: "/images/food-burger.jpg",
  burgers: "/images/food-burger.jpg",
  american: "/images/food-burger.jpg",
  // Thai
  thai: "/images/food-thai.jpg",
  // Indian / Curry
  indian: "/images/food-curry.jpg",
  curry: "/images/food-curry.jpg",
  // Mexican
  mexican: "/images/food-tacos.jpg",
  tacos: "/images/food-tacos.jpg",
  burritos: "/images/food-tacos.jpg",
  nachos: "/images/food-nachos.jpg",
  // Ramen / Noodles
  ramen: "/images/food-ramen.jpg",
  noodles: "/images/food-ramen.jpg",
  udon: "/images/food-ramen.jpg",
  // Pasta / Italian
  pasta: "/images/food-pasta.jpg",
  italian: "/images/food-pasta.jpg",
  // Poke / Hawaiian
  poke: "/images/food-poke.jpg",
  hawaiian: "/images/food-poke.jpg",
  // Salad / Healthy
  salad: "/images/food-salad.jpg",
  healthy: "/images/food-salad.jpg",
  vegan: "/images/food-salad.jpg",
  vegetarian: "/images/food-salad.jpg",
  // Chinese
  chinese: "/images/food-chinese.jpg",
  "dim sum": "/images/food-dumplings.jpg",
  dumpling: "/images/food-dumplings.jpg",
  dumplings: "/images/food-dumplings.jpg",
  gyoza: "/images/food-gyoza.jpg",
  "fried rice": "/images/food-fried-rice.jpg",
  // BBQ / Grill
  bbq: "/images/food-bbq.jpg",
  barbecue: "/images/food-bbq.jpg",
  grilled: "/images/food-bbq.jpg",
  ribs: "/images/food-bbq.jpg",
  // Sandwiches / Deli
  sandwich: "/images/food-sandwich.jpg",
  sandwiches: "/images/food-sandwich.jpg",
  sub: "/images/food-sandwich.jpg",
  deli: "/images/food-sandwich.jpg",
  hoagie: "/images/food-sandwich.jpg",
  // Seafood / Fish
  seafood: "/images/food-seafood.jpg",
  fish: "/images/food-seafood.jpg",
  shrimp: "/images/food-seafood.jpg",
  lobster: "/images/food-lobster.jpg",
  // Steak / Steakhouse
  steak: "/images/food-steak.jpg",
  steakhouse: "/images/food-steak.jpg",
  // Chicken
  chicken: "/images/food-chicken.jpg",
  "fried chicken": "/images/food-chicken.jpg",
  // Breakfast / Brunch
  breakfast: "/images/food-breakfast.jpg",
  brunch: "/images/food-breakfast.jpg",
  waffles: "/images/food-waffles.jpg",
  pancakes: "/images/food-waffles.jpg",
  // Wings
  wings: "/images/food-wings.jpg",
  "chicken wings": "/images/food-wings.jpg",
  // Mediterranean / Middle Eastern
  mediterranean: "/images/food-mediterranean.jpg",
  greek: "/images/food-mediterranean.jpg",
  falafel: "/images/food-falafel.jpg",
  hummus: "/images/food-falafel.jpg",
  shawarma: "/images/food-shawarma.jpg",
  kebab: "/images/food-shawarma.jpg",
  // Korean
  korean: "/images/food-korean.jpg",
  kbbq: "/images/food-korean.jpg",
  bibimbap: "/images/food-korean.jpg",
  // Vietnamese / Pho
  vietnamese: "/images/food-pho.jpg",
  pho: "/images/food-pho.jpg",
  // Soup
  soup: "/images/food-soup.jpg",
  broth: "/images/food-soup.jpg",
  chowder: "/images/food-soup.jpg",
  // Dessert / Sweets
  dessert: "/images/food-dessert.jpg",
  cake: "/images/food-cheesecake.jpg",
  cheesecake: "/images/food-cheesecake.jpg",
  "ice cream": "/images/food-dessert.jpg",
  // Drinks
  boba: "/images/food-boba.jpg",
  "bubble tea": "/images/food-boba.jpg",
  // Hot dog
  hotdog: "/images/food-hotdog.jpg",
  "hot dog": "/images/food-hotdog.jpg",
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
  for (const cat of [
    "pizza", "sushi", "burgers", "thai", "indian", "mexican", "ramen", "pasta", "poke", "healthy",
    "chinese", "bbq", "sandwich", "seafood", "steak", "chicken", "breakfast", "wings",
    "mediterranean", "korean", "vietnamese", "pho", "soup", "dessert", "boba",
    "falafel", "shawarma", "gyoza", "dumplings", "hotdog", "nachos", "waffles",
  ]) {
    if (term.includes(cat)) return cat
  }
  return searched.toLowerCase()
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

function transformToFoodItems(data: SearchOutput, startId = 1): FoodItem[] {
  const items: FoodItem[] = []
  let idCounter = startId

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

export async function POST(request: Request) {
  try {
    const body = await request.json() as {
      location: string
      cuisine: string
      platforms?: string[]
      maxResults?: number
      noItems?: number
    }

    if (!body.location || !body.cuisine) {
      return new Response(
        `data: ${JSON.stringify({ type: "error", message: "Missing required fields: location, cuisine" })}\n\n`,
        { status: 400, headers: { "Content-Type": "text/event-stream" } }
      )
    }

    const platforms = (body.platforms ?? ["doordash", "ubereats", "grubhub"]).filter(
      (p) => ["doordash", "ubereats", "grubhub"].includes(p)
    )

    const encoder = new TextEncoder()

    const stream = new ReadableStream({
      start(controller) {
        let closed = false
        const close = () => {
          if (closed) return
          closed = true
          try {
            controller.close()
          } catch {
            // controller already closed
          }
        }
        const send = (event: object) => {
          if (closed) return
          try {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`))
          } catch {
            // controller already closed
          }
        }

        const scriptPath = path.join(process.cwd(), "agents", "search_api.py")
        const args = [
          scriptPath,
          "--location", body.location,
          "--cuisine", body.cuisine,
          "--platforms", ...platforms,
          "--max-results", String(body.maxResults ?? 3),
          "--no-items", String(body.noItems ?? 2),
        ]

        // Spread Railway env vars; only include BROWSER_USE_API_KEY if it is
        // actually set so Python's load_dotenv() can fall back to agents/.env
        // when the key is not wired as a Railway env var.
        const env: NodeJS.ProcessEnv = { ...process.env }
        if (!env.BROWSER_USE_API_KEY) delete env.BROWSER_USE_API_KEY
        env.BROWSER_USE_MODEL = env.BROWSER_USE_MODEL ?? "bu-1-0"

        const proc = spawn("python3", args, {
          cwd: path.join(process.cwd(), "agents"),
          env,
        })

        let stdout = ""
        let stderrBuf = ""
        // Track how many food items have been sent so far for unique ID generation
        let sentItemCount = 1

        proc.stdout.on("data", (chunk: Buffer) => {
          stdout += chunk.toString()
        })

        proc.stderr.on("data", (chunk: Buffer) => {
          stderrBuf += chunk.toString()
          const lines = stderrBuf.split("\n")
          stderrBuf = lines.pop() ?? ""
          for (const line of lines) {
            try {
              const parsed = JSON.parse(line) as {
                type: string
                agent?: string
                message?: string
                platform?: string
                data?: PlatformResult
                error?: string
              }

              if (parsed.type === "trace" && parsed.agent && parsed.message) {
                send({ type: "trace", agent: parsed.agent, message: parsed.message })
                continue
              }

              // Platform finished — stream its items immediately
              if (parsed.type === "platform_result" && parsed.platform && parsed.data) {
                const partial = transformToFoodItems(
                  {
                    location: body.location,
                    cuisine_searched: body.cuisine,
                    results_by_platform: { [parsed.platform]: parsed.data },
                  },
                  sentItemCount,
                )
                sentItemCount += partial.length
                send({ type: "partial", platform: parsed.platform, items: partial })
                continue
              }

              if (parsed.type === "platform_error" && parsed.platform) {
                send({ type: "platform_error", platform: parsed.platform, message: parsed.error ?? "Failed" })
                continue
              }
            } catch { /* not JSON, fall through */ }

            console.error("[search agents stderr]", line)
            const match = line.match(/^\[(\w+)\]\s+(\d+)\s+restaurants?/)
            if (match) {
              send({ type: "progress", agent: match[1], count: parseInt(match[2], 10) })
            }
          }
        })

        proc.on("close", (code: number | null) => {
          if (stderrBuf) console.error("[search agents stderr]", stderrBuf)
          try {
            if (code === 0 && stdout.trim()) {
              const data = JSON.parse(stdout.trim()) as SearchOutput
              const errors = data.errors_by_platform ?? {}
              // Signal completion — frontend already has items from partial events
              send({ type: "done", items: [], fallback: false, errorsByPlatform: errors })
            } else if (sentItemCount === 1) {
              // No partials were sent at all
              send({ type: "error", message: `Agent exited with code ${code}` })
            } else {
              // Some partials came through — treat as done
              send({ type: "done", items: [], fallback: false, errorsByPlatform: {} })
            }
          } catch {
            send({ type: "error", message: "Failed to parse agent output" })
          }
          close()
        })

        proc.on("error", (err: Error) => {
          console.error("[search agents spawn error]", err.message)
          send({ type: "error", message: err.message })
          close()
        })
      },
    })

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive",
      },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Search failed"
    console.error("[/api/search]", message)
    return new Response(
      `data: ${JSON.stringify({ type: "error", message })}\n\n`,
      { status: 500, headers: { "Content-Type": "text/event-stream" } }
    )
  }
}
