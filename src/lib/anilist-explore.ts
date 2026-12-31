// AniList GraphQL — free, no auth, 90 req/min. Server-side only.
// Powers the Explore page: browse + detail + recommendations + relations.

import type { Loose } from "./json"
import { MediaType } from "./types"

// Tabs partition by FORMAT first (a JP light novel must not leak into the
// manga tab), then by country for manga vs manhwa.
const FILTERS: Record<MediaType, string> = {
  manga: 'countryOfOrigin: JP, format_in:[MANGA,ONE_SHOT]',
  manhwa: 'countryOfOrigin: KR, format_in:[MANGA,ONE_SHOT]',
  light_novel: "format: NOVEL",
}

// Jikan genre ID mapping (MyAnimeList genre IDs)
const genreNameToId: Record<string, number> = {
  Action: 1,
  Adventure: 2,
  Comedy: 4,
  Drama: 8,
  Ecchi: 9,
  Fantasy: 10,
  Horror: 14,
  Mecha: 18,
  Music: 19,
  Mystery: 7,
  Psychological: 40,
  Romance: 22,
  "Sci-Fi": 24,
  "Slice of Life": 36,
  Sports: 30,
  Supernatural: 37,
  Thriller: 41,
}

interface RawMedia {
  id: number
  title: { romaji: string | null; english: string | null }
  coverImage: { large: string } | null
  bannerImage: string | null
  description: string | null
  averageScore: number | null
  format: string | null
  chapters: number | null
  volumes: number | null
  genres: string[] | null
  tags: { name: string }[] | null
  status: string | null
  countryOfOrigin?: string | null
}

function resolveMediaType(item: RawMedia): MediaType {
  if (item.format === "NOVEL") return "light_novel"
  if (item.countryOfOrigin === "KR" || item.countryOfOrigin === "CN") return "manhwa"
  return "manga"
}

function mapMedia(item: RawMedia) {
  return {
    id: item.id,
    title: item.title.romaji || item.title.english || "?",
    englishTitle: item.title.english || null,
    mediaType: resolveMediaType(item),
    imageUrl: item.coverImage?.large || "",
    bannerUrl: item.bannerImage || null,
    // Strip HTML tags from AniList descriptions (asHtml:false keeps <br>).
    description: (item.description ?? "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]*>/g, "")
      .trim(),
    score: item.averageScore, // 100-scale, displayed as "86%"
    format: item.format,
    chapters: item.chapters,
    volumes: item.volumes,
    genres: item.genres ?? [],
    tags: (item.tags ?? [])
      .map((t) => t.name)
      .filter((name) => {
        const n = name.toLowerCase()
        // Filter out highly specific tropes, controversial, meta, and adult/sensitive tags.
        const blocked = [
          "heterosexual", "bisexual", "homosexual", "lgbtq+ themes",
          "long strip", "cgi", "full color", "primarily female cast",
          "primarily male cast", "primarily child cast", "primarily teen cast",
          "slavery", "polyamorous", "female harem", "male harem", "harem",
          "nudity", "incest", "gore", "bdsm", "crossdressing", "nekomimi",
          "meta", "otaku culture", "language barrier", "matriarchy", "patriarchy"
        ]
        return !blocked.includes(n)
      })
      .slice(0, 8), // cap at 8 most relevant tags
    status: item.status,
    countryOfOrigin: item.countryOfOrigin ?? null,
  }
}

export interface ExplorePageInfo {
  hasNextPage: boolean
  lastPage: number | null
}

export interface ExploreListResult {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  items: Loose[]
  pageInfo: ExplorePageInfo
}

export async function exploreList(mediaType: MediaType | "all", page: number, search?: string, genres?: string[], tag?: string): Promise<ExploreListResult> {
  if (!Number.isInteger(page) || page < 1) throw new Error("bad page")
  const noPage: ExplorePageInfo = { hasNextPage: false, lastPage: null }
  const fallback = async (): Promise<ExploreListResult> => {
    // Global ("all") search is AniList-only; type-specific fallbacks would
    // mislabel formats, so return empty rather than wrong-type results.
    if (mediaType === "all") return { items: [], pageInfo: { ...noPage, lastPage: 1 } }
    // Try Kitsu first (most reliable)
    try {
      const kitsu = await kitsuExplore(mediaType, page, search)
      if (kitsu.length > 0) return { items: kitsu, pageInfo: { hasNextPage: kitsu.length >= 20, lastPage: null } }
    } catch {}
    console.warn("Kitsu failed, trying Jikan fallback")
    try {
      const jikan = await jikanExplore(mediaType, page, search, genres)
      if (jikan.length > 0) return { items: jikan, pageInfo: { hasNextPage: jikan.length >= 20, lastPage: null } }
    } catch {}
    console.warn("Jikan failed, using MangaDex fallback")
    const md = await mangaDexExplore(mediaType, page, search)
    return { items: md, pageInfo: { hasNextPage: md.length >= 20, lastPage: null } }
  }
  try {
    const filter = mediaType === "all" ? "" : FILTERS[mediaType] || FILTERS.manga
    const sort = search ? "" : ",sort:TRENDING_DESC"
    const genreFilter =
      genres && genres.length > 0
        ? `,genre_in:[${genres.map((g) => JSON.stringify(g)).join(",")}]`
        : ""
    const tagFilter = tag ? `,tag_in:[${JSON.stringify(tag)}]` : ""
    const searchArg = search ? `search:$s,` : ""
    const query = `query(${search ? '$s:String,' : ''}$p:Int){Page(perPage:24,page:$p){pageInfo{hasNextPage lastPage}media(${searchArg}type:MANGA,isAdult:false,${filter}${sort}${genreFilter}${tagFilter}){id title{romaji english} coverImage{large} description(asHtml:false) averageScore format chapters volumes genres tags{name} status countryOfOrigin}}}`
    const variables: Loose = { p: page }
    if (search) variables.s = search.trim()
    const res = await anilistFetch(JSON.stringify({ query, variables }), 900)
    if (!res.ok) throw new Error(`AniList error ${res.status}`)
    const json = await res.json()
    const pageData = json.data?.Page
    const items = ((pageData?.media ?? []) as RawMedia[]).map(mapMedia)
    if (items.length === 0) {
      return await fallback()
    }
    const pi = pageData?.pageInfo
    return {
      items,
      pageInfo: {
        hasNextPage: Boolean(pi?.hasNextPage),
        lastPage: typeof pi?.lastPage === "number" ? pi.lastPage : null,
      },
    }
  } catch (e) {
    console.warn("AniList failed", e)
    return await fallback()
  }
}

const KITSU_UA = "Mozilla/5.0 (compatible; KuroTracker/1.0; +https://kuro-tracker.vercel.app)"

// posterImage = portrait (grid + detail cover), coverImage = landscape banner.
function mapKitsuManga(item: Loose) {
  const attrs = item?.attributes ?? {}
  return {
    id: parseInt(item.id, 10),
    title: attrs.canonicalTitle || attrs.titles?.en_jp || attrs.titles?.en || "?",
    imageUrl: attrs.posterImage?.large || attrs.coverImage?.original || "",
    bannerUrl: attrs.coverImage?.original ?? null,
    description: attrs.synopsis ?? "",
    score: attrs.averageRating ? Math.round(parseFloat(attrs.averageRating) * 10) / 10 : null,
    format: attrs.subtype ?? null,
    chapters: attrs.chapterCount ?? null,
    volumes: attrs.volumeCount ?? null,
    genres: [] as string[],
    tags: [] as string[],
    status: attrs.status ?? null,
    countryOfOrigin: null as string | null,
  }
}

const DETAIL_NODE =
  "id title{romaji english} coverImage{large extraLarge} format averageScore chapters volumes genres status countryOfOrigin"

// The explore list ships AniList ids, so detail must resolve against AniList
// too. Kitsu stays as a fallback only for links saved while the list was
// Kitsu-backed (those ids are small integers Kitsu hands out).
const DETAIL_QUERY = `query($id:Int){
  Media(id:$id,type:MANGA){
    id title{romaji english} coverImage{extraLarge large} bannerImage
    description(asHtml:false) averageScore format chapters volumes genres tags{name} status countryOfOrigin
    relations{edges{relationType node{${DETAIL_NODE}}}}
    recommendations(perPage:12,sort:RATING_DESC){nodes{mediaRecommendation{${DETAIL_NODE}}}}
  }
}`

const RELATION_KEEP = new Set(["SEQUEL", "PREQUEL", "SIDE_STORY", "SPIN_OFF"])

// Next's data cache stores whatever came back, including 429/5xx from AniList.
// A single rate-limited call then poisons that id for the whole revalidate
// window (an hour of "not found"). Cache only successful responses: Loosething
// that is not ok is re-fetched once with no-store to get the real answer.
async function anilistFetch(body: string, revalidate: number) {
  const opts = {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(12000),
    body,
  }
  const first = await fetch("https://graphql.anilist.co", { ...opts, next: { revalidate } })
  if (first.ok) return first
  const retry = await fetch("https://graphql.anilist.co", { ...opts, cache: "no-store" })
  return retry.ok ? retry : first
}

async function anilistDetail(id: number) {
  try {
    const res = await anilistFetch(JSON.stringify({ query: DETAIL_QUERY, variables: { id } }), 3600)
    if (!res.ok) return null
    const m = (await res.json())?.data?.Media
    if (!m) return null

    const seen = new Set<string>()
    const relations = (m.relations?.edges ?? [])
      .filter((e: Loose) => RELATION_KEEP.has(e.relationType) && e.node?.coverImage?.large)
      .map((e: Loose) => ({ relation: e.relationType, ...mapMedia(e.node) }))
      .sort((a: Loose, b: Loose) => RELATION_KEEP.has(a.relation) && a.relation.localeCompare(b.relation))
      .filter((r: Loose) => !seen.has(r.title) && seen.add(r.title))
      .slice(0, 12)

    const recommendations = (m.recommendations?.nodes ?? [])
      .map((n: Loose) => n.mediaRecommendation)
      .filter((n: Loose) => n?.coverImage?.large)
      .map(mapMedia)
      .slice(0, 12)

    const base = mapMedia(m)
    return {
      ...base,
      genres: (m.genres ?? []).slice(0, 5),
      tags: base.tags,
      recommendations,
      relations,
    }
  } catch {
    return null
  }
}

// Kitsu-backed detail kept for title ids from older shared links.
async function kitsuDetail(kitsuId: number) {
  try {
    const [res, relRes] = await Promise.all([
      fetch(`https://kitsu.io/api/edge/manga/${kitsuId}?include=categories`, {
        headers: { "User-Agent": KITSU_UA },
        signal: AbortSignal.timeout(12000),
        next: { revalidate: 3600 },
      }),
      fetch(`https://kitsu.io/api/edge/manga/${kitsuId}/media-relationships?include=destination`, {
        headers: { "User-Agent": KITSU_UA },
        signal: AbortSignal.timeout(12000),
        next: { revalidate: 3600 },
      }),
    ])
    if (!res.ok) return null
    const json = await res.json()
    if (!json.data) return null

    const categories: string[] = (json.included ?? [])
      .filter((i: Loose) => i.type === "categories")
      .map((i: Loose) => i.attributes?.title)
      .filter(Boolean)

    const RELATION: Record<string, string> = {
      sequel: "SEQUEL",
      prequel: "PREQUEL",
      side_story: "SIDE_STORY",
      spin_off: "SPIN_OFF",
    }
    const ORDER = ["SEQUEL", "PREQUEL", "SIDE_STORY", "SPIN_OFF"]
    const relJson = relRes.ok ? await relRes.json() : { data: [], included: [] }
    const destById = new Map<string, Loose>((relJson.included ?? []).map((i: Loose) => [i.id, i]))
    // Kitsu can carry one title as several distinct records (same canonicalTitle,
    // different id), so dedupe by title, not id. Sort already put highest-priority role first.
    const seenRel = new Set<string>()
    const relations = (relJson.data ?? [])
      .flatMap((r: Loose) => {
        const relation = RELATION[r.attributes?.role]
        const dest = destById.get(r.relationships?.destination?.data?.id)
        if (!relation || !dest) return []
        const mapped = { relation, ...mapKitsuManga(dest) }
        return mapped.imageUrl ? [mapped] : []
      })
      .sort((a: Loose, b: Loose) => ORDER.indexOf(a.relation) - ORDER.indexOf(b.relation))
      .filter((r: Loose) => !seenRel.has(r.title) && seenRel.add(r.title))
      .slice(0, 12)

    // AniList genre_in only accepts its own genre list; anything else is a tag.
    const ANILIST_GENRES = new Set([
      "Action", "Adventure", "Comedy", "Drama", "Ecchi", "Fantasy", "Gourmet",
      "Horror", "Mystery", "Romance", "Sci-Fi", "Slice of Life", "Sports",
      "Supernatural", "Suspense",
    ])
    return {
      ...mapKitsuManga(json.data),
      genres: categories.filter((c) => ANILIST_GENRES.has(c)).slice(0, 5),
      tags: categories.filter((c) => !ANILIST_GENRES.has(c)).slice(0, 8),
      recommendations: [],
      relations,
    }
  } catch {
    return null
  }
}

// AniList id first (that's what the list hands out), Kitsu only for legacy links.
export async function exploreDetail(id: number) {
  if (!Number.isSafeInteger(id) || id < 1) throw new Error("bad id")
  return (await anilistDetail(id)) ?? (await kitsuDetail(id))
}

async function jikanExplore(mediaType: MediaType, page: number, search?: string, genres?: string[]) {
  const typeMap: Record<MediaType, string> = {
    manga: "manga",
    manhwa: "manhwa",
    light_novel: "lightnovel",
  }
  const url = new URL("https://api.jikan.moe/v4/manga")
  url.searchParams.set("page", String(page))
  url.searchParams.set("limit", "24")
  url.searchParams.set("order_by", "score")
  url.searchParams.set("sort", "desc")
  const jikanType = typeMap[mediaType] || "manga"
  url.searchParams.set("type", jikanType)
  if (search) {
    url.searchParams.set("q", search.trim())
  }
  if (genres && genres.length > 0) {
    const ids = genres.map(g => genreNameToId[g]).filter(id => id != null)
    if (ids.length > 0) {
      url.searchParams.set("genres", ids.join(","))
    }
  }
  const res = await fetch(url.toString(), {
    signal: AbortSignal.timeout(12000),
    next: { revalidate: 900 },
  })
  if (!res.ok) throw new Error(`Jikan error ${res.status}`)
  const json = await res.json()
  const data = json.data || []
  return data.map((item: Loose) => ({
    id: item.mal_id,
    title: item.title || "?",
    imageUrl: item.images?.jpg?.image_url || "",
    score: item.score ? Math.round(item.score * 10) : null,
    format: item.type || null,
  }))
}

async function mangaDexExplore(mediaType: MediaType, page: number, search?: string) {
  const url = new URL("https://api.mangadex.org/manga")
  url.searchParams.set("limit", "24")
  url.searchParams.set("offset", String((page - 1) * 24))
  url.searchParams.set("includes[]", "cover_art")
  url.searchParams.set("contentRating[]", "safe")
  url.searchParams.set("order[followedCount]", "desc")
  if (mediaType === "manhwa") {
    url.searchParams.set("originalLanguage[]", "ko")
  }
  if (search) {
    url.searchParams.set("title", search.trim())
  }
  const res = await fetch(url.toString(), {
    signal: AbortSignal.timeout(12000),
    next: { revalidate: 900 },
  })
  if (!res.ok) throw new Error(`MangaDex error ${res.status}`)
  const json = await res.json()
  const data = json.data || []
  return data.map((item: Loose) => {
    const cover = item.relationships?.find((r: Loose) => r.type === "cover_art")?.id
    return {
      id: item.id,
      title: item.attributes?.title?.en || Object.values(item.attributes?.title || {})[0] || "?",
      imageUrl: cover ? `https://uploads.mangadex.org/covers/${item.id}/${cover}.256.jpg` : "",
      score: null,
      format: item.attributes?.publicationDemographic || item.attributes?.contentRating || null,
    }
  })
}

async function kitsuExplore(mediaType: MediaType, page: number, search?: string) {
  // Kitsu API fallback
  const url = new URL("https://kitsu.io/api/edge/manga")
  url.searchParams.set("page[limit]", "20")
  // Kitsu re-serves the same window for the first offset step, so offset 0 and
  // offset 20 return identical items. Page past that duplicate window.
  // ponytail: the 20 items in the skipped window stay unreachable; move to
  // another provider if the full catalog ever matters.
  const offset = page <= 1 ? 0 : (page - 1) * 20 + 20
  url.searchParams.set("page[offset]", String(offset))
  // Map media type to Kitsu subtype
  const subtypeMap: Record<MediaType, string> = {
    manga: "manga",
    manhwa: "manhwa",
    light_novel: "novel",
  }
  url.searchParams.set("filter[subtype]", subtypeMap[mediaType] || "manga")
  if (search) {
    url.searchParams.set("filter[text]", search.trim())
  }
  const res = await fetch(url.toString(), {
    signal: AbortSignal.timeout(12000),
    next: { revalidate: 900 },
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; KuroTracker/1.0; +https://kuro-tracker.vercel.app)"
    }
  })
  if (!res.ok) throw new Error(`Kitsu error ${res.status}`)
  const json = await res.json()
  const data = json.data || []
  return data.map((item: Loose) => {
    const attrs = item.attributes
    const cover = attrs?.coverImage?.original || attrs?.posterImage?.large || null
    return {
      id: parseInt(item.id, 10),
      title: attrs?.titles?.en_jp || attrs?.titles?.en || attrs?.titles?.ja_jp || "?",
      imageUrl: cover || "",
      score: attrs?.averageRating ? Math.round(parseFloat(attrs.averageRating) * 10) / 10 : null,
      format: attrs?.subtype || attrs?.status || null,
    }
  })
}