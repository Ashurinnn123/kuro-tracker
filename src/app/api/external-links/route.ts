// Resolve direct "Where to Read" URLs for a library title.
// Currently only MangaDex needs server-side resolution (its API is DNS-pinned
// on this network); AniList ids are resolved client-side via searchCovers.

import { NextRequest, NextResponse } from "next/server"
import { searchMangaDex, pickExactMangaDex } from "@/lib/mangadex"

export const runtime = "nodejs"
export const maxDuration = 20

// ponytail: per-instance cache, resets on redeploy. Title→id mapping rarely
// changes; 1h TTL keeps the Where-to-Read buttons instant on repeat visits.
const cache = new Map<string, { id: string | null; at: number }>()
const TTL_MS = 60 * 60 * 1000

export async function GET(request: NextRequest) {
  const title = request.nextUrl.searchParams.get("title")?.trim() ?? ""
  if (title.length < 2 || title.length > 200) {
    return NextResponse.json({ error: "Title required" }, { status: 400 })
  }

  const key = title.toLowerCase()
  const cached = cache.get(key)
  if (cached && Date.now() - cached.at < TTL_MS) {
    return NextResponse.json({ mangaDexId: cached.id })
  }

  let mangaDexId: string | null = null
  try {
    const hits = await searchMangaDex(title)
    // Exact title/alt match only — otherwise the button falls back to search.
    mangaDexId = pickExactMangaDex(hits, title)?.id ?? null
  } catch {
    mangaDexId = null
  }

  if (cache.size > 500) cache.clear()
  cache.set(key, { id: mangaDexId, at: Date.now() })

  return NextResponse.json({ mangaDexId })
}
