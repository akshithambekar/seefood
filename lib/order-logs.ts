/**
 * In-memory per-order log store.
 * Safe for Railway single-instance deployments.
 * Logs are cleared automatically when the result endpoint is called.
 */

const MAX_LINES = 200

const _store = new Map<string, string[]>()

export function appendOrderLogs(orderId: string, lines: string[]): void {
  const existing = _store.get(orderId) ?? []
  const next = [...existing, ...lines].slice(-MAX_LINES)
  _store.set(orderId, next)
}

export function getOrderLogs(orderId: string): string[] {
  return _store.get(orderId) ?? []
}

export function clearOrderLogs(orderId: string): void {
  _store.delete(orderId)
}
