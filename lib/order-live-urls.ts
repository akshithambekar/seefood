/**
 * In-memory per-order live view URL store.
 * Safe for Railway single-instance deployments.
 * URLs are cleared automatically when the result endpoint is called.
 */

const liveUrls = new Map<string, string>()

export function setLiveUrl(orderId: string, url: string): void {
  liveUrls.set(orderId, url)
}

export function getLiveUrl(orderId: string): string | null {
  return liveUrls.get(orderId) ?? null
}

export function clearLiveUrl(orderId: string): void {
  liveUrls.delete(orderId)
}
