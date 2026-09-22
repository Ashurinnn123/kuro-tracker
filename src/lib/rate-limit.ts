// Simple in-memory rate limiter for server actions (per instance)
type RateLimitInfo = {
  count: number
  expiresAt: number
}

const store = new Map<string, RateLimitInfo>()

export function checkRateLimit(ip: string, limit: number, windowMs: number): boolean {
  const now = Date.now()
  const info = store.get(ip)

  if (!info || info.expiresAt < now) {
    store.set(ip, { count: 1, expiresAt: now + windowMs })
    return true
  }

  if (info.count >= limit) {
    return false
  }

  info.count += 1
  store.set(ip, info)
  return true
}

// Clean up expired entries every 15 minutes to prevent memory leaks in long-running processes
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    const now = Date.now()
    store.forEach((info, key) => {
      if (info.expiresAt < now) {
        store.delete(key)
      }
    })
  }, 15 * 60 * 1000)
}
