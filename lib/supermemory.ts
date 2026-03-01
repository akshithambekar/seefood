import Supermemory from "supermemory"

let client: Supermemory | null = null

export function getSupermemoryClient(): Supermemory {
  if (!client) {
    client = new Supermemory({
      apiKey: process.env.SUPERMEMORY_API_KEY,
    })
  }
  return client
}

export function containerTagForUser(userId: string): string {
  return `seefood_user_${userId}`
}
