/** Скользящее окно: не больше `limit` разрешений за `windowMs`. Счётчик живёт в памяти процесса. */
export type RateLimiter = { tryTake(now?: number): boolean }

export function createRateLimiter(limit: number, windowMs: number): RateLimiter {
  const taken: number[] = []
  return {
    tryTake(now = Date.now()) {
      while (taken.length > 0 && now - taken[0]! >= windowMs) taken.shift()
      if (taken.length >= limit) return false
      taken.push(now)
      return true
    },
  }
}
