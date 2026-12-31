// Server-side MangaDex access.
//
// IMPORTANT (this machine): the ISP intercepts plaintext DNS on port 53 and
// poisons api.mangadex.org to a dead edge IP (202.169.44.80). We therefore
// resolve api.mangadex.org once via Cloudflare DoH (JSON) and pin requests to
// the real IP manually — TLS stays valid because we set servername (SNI).
// On Vercel this is harmless and works the same.

import type { Loose } from "./json"
import * as https from "https"

async function fetchJson(url: string, timeoutMs = 10000): Promise<Loose | null> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, { signal: controller.signal })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

// ponytail: cached per instance — refresh on redeploy.
// Upgrade path: periodic re-resolution + retry next Answer IP on failure.
let mdAddress: string | null = null

export async function mangadexAddress(): Promise<string | null> {
  if (mdAddress) return mdAddress
  const j = await fetchJson(
    "https://cloudflare-dns.com/dns-query?name=api.mangadex.org&type=A",
    10000
  )
  const answer = (j?.Answer || []).find((a: Loose) => a.type === 1 && typeof a.data === "string")
  if (answer && /^\d{1,3}(\.\d{1,3}){3}$/.test(answer.data)) {
    mdAddress = answer.data
  }
  return mdAddress
}

// Pinned raw-TLS fallback for networks whose DNS poisons api.mangadex.org.
// Normal fetch is tried first: it is faster and is what works on Vercel,
// where the raw-IP + SNI path can be reset by the egress network.
export async function mdGetJson(pathAndQuery: string): Promise<Loose | null> {
  try {
    const res = await fetch(`https://api.mangadex.org${pathAndQuery}`, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(12000),
    })
    if (res.ok) return await res.json()
  } catch {
    // fall through to the DNS-pinned path
  }
  const address = await mangadexAddress()
  if (!address) return null
  return mdGet(pathAndQuery, address)
}

function mdGet(pathAndQuery: string, address: string): Promise<Loose | null> {
  return new Promise((resolve) => {
    const req = https.get(
      {
        hostname: address,
        servername: "api.mangadex.org", // SNI — certificate matches this name
        path: pathAndQuery,
        headers: {
          host: "api.mangadex.org",
          accept: "application/json",
          "user-agent": "KuroTracker/1.0 (reading tracker; contact: dev)",
        },
        timeout: 12000,
      },
      (res) => {
        let body = ""
        res.on("data", (c) => (body += c))
        res.on("end", () => {
          try {
            resolve(JSON.parse(body))
          } catch {
            resolve(null)
          }
        })
      }
    )
    req.on("timeout", () => {
      req.destroy()
      resolve(null)
    })
    req.on("error", () => resolve(null))
  })
}

const CONTENT_RATINGS =
  "contentRating%5B%5D=safe&contentRating%5B%5D=suggestive&contentRating%5B%5D=erotica"

export interface MangaDexManga {
  id: string
  attributes?: {
    title?: Record<string, string>
    altTitles?: Record<string, string>[]
    [key: string]: unknown
  }
}

// Up to 20 search hits; the caller picks the exact title match. Loose fuzzy
// first-hit matching deep-linked "Naruto" to "Renge to Naruto!", and the real
// Naruto entry sits around position 10, so 8 hits were not enough.
export async function searchMangaDex(title: string): Promise<MangaDexManga[]> {
  const search = await mdGetJson(
    `/manga?title=${encodeURIComponent(title)}&limit=20&${CONTENT_RATINGS}`
  )
  return (search?.data ?? []) as MangaDexManga[]
}

// Normalize for title comparison: lowercase, strip punctuation, collapse spaces.
function norm(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9fff]+/g, " ").trim()
}

// Exact match against the MD main title or any alt title. Containment is
// deliberately NOT accepted: it linked "Naruto" to "Renge to Naruto!" and
// "Solo Leveling" to its Ragnarok sequel.
export function pickExactMangaDex(
  mangas: MangaDexManga[],
  title: string
): MangaDexManga | null {
  const wanted = norm(title)
  if (wanted.length < 2) return null

  // Pass 1: the entry's own main title. Prevents an edition (e.g. "One Piece
  // (Official Colored)") from winning over the parent series via an alt.
  for (const manga of mangas) {
    const main = manga.attributes?.title ? Object.values(manga.attributes.title) : []
    if (main.some((raw) => norm(raw) === wanted)) return manga
  }
  // Pass 2: alt titles (romaji/English aliases of the parent entry).
  for (const manga of mangas) {
    const alts = (manga.attributes?.altTitles ?? []).flatMap((o) => Object.values(o))
    if (alts.some((raw) => norm(raw) === wanted)) return manga
  }
  return null
}
