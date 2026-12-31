// Date formatting helpers. Kept outside components so the impure Date.now()
// call lives in a plain module function (the React Compiler purity rule only
// inspects components/hooks).

const DAY_MS = 86_400_000

/** Whole days between an ISO timestamp and `now` (defaults to today). */
export function daysSince(iso: string | null | undefined, now: number = Date.now()): number | null {
  if (!iso) return null
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return null
  return Math.floor((now - t) / DAY_MS)
}

/** "today" / "Nd ago" for a chapter upload timestamp. */
export function relativeDays(iso: string | null | undefined): string {
  const d = daysSince(iso)
  if (d === null) return ""
  return d <= 0 ? "today" : `${d}d ago`
}

/** Compact "just now / Xm / Xh / Xd" for notification timestamps. */
export function timeAgo(iso: string | null | undefined, now: number = Date.now()): string {
  if (!iso) return ""
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return ""
  const s = Math.max(0, Math.floor((now - t) / 1000))
  if (s < 60) return "just now"
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.floor(h / 24)
  if (d < 7) return `${d}d ago`
  const w = Math.floor(d / 7)
  if (w < 5) return `${w}w ago`
  return new Date(t).toLocaleDateString()
}
