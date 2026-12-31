import type { ReadingStatus } from "./types"

// Match external catalog titles (AniList/MangaDex) against the user's library.
// Exact normalized title only — containment is deliberately avoided so
// "Naruto" never matches "Renge to Naruto!".

export interface LibraryTitleLike {
  id?: string
  title: string
  media_type: string
  status?: ReadingStatus | null
}

/** Lowercase, strip accents/punctuation, collapse whitespace. Keeps CJK. */
export function normalizeTitle(s?: string | null): string {
  return (s ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9fff]+/g, " ")
    .trim()
}

/**
 * Find a library row for a catalog title. When any candidate matches any of the
 * catalog's titles (romaji + english), returns it — preferring matching media_type
 * so an LN and manga sharing a name don't collide.
 */
export function findLibraryTitle<T extends LibraryTitleLike>(
  titles: T[],
  candidates: string | (string | null | undefined)[],
  mediaType?: string | null
): T | undefined {
  const list = Array.isArray(candidates) ? candidates : [candidates]
  const wanted = new Set(list.map(normalizeTitle).filter(Boolean))
  if (wanted.size === 0) return undefined

  // Pass 1: exact normalized match WITH matching media_type (so an LN and
  // manga sharing a name don't collide). When mediaType is omitted (e.g. legacy
  // fallback hits without format), fall back to title-only match.
  if (mediaType) {
    return titles.find(
      (t) => t.media_type === mediaType && wanted.has(normalizeTitle(t.title))
    )
  }
  return titles.find((t) => wanted.has(normalizeTitle(t.title)))
}

