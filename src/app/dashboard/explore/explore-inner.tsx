"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Search, Loader2, ChevronDown, Check, RefreshCw } from "lucide-react"
import { Input } from "@/components/ui/input"
import { MediaType } from "@/lib/types"
import { useLibrary } from "@/components/library/library-provider"
import { findLibraryTitle } from "@/lib/library-match"
import { STATUS_META } from "@/lib/constants"

interface ExploreItem {
  id: number
  title: string
  englishTitle?: string | null
  imageUrl: string
  score: number | null
  format: string | null
  mediaType?: MediaType
}

const TYPE_BADGE: Record<MediaType, string> = {
  manga: "Manga",
  manhwa: "Manhwa",
  light_novel: "LN",
}

const TABS: { key: MediaType; label: string }[] = [
  { key: "manga", label: "Manga" },
  { key: "manhwa", label: "Manhwa" },
  { key: "light_novel", label: "Light Novel" },
]

// AniList's fixed genre enum — multi-select in the Genres dropdown.
const GENRES = [
  "Action", "Adventure", "Comedy", "Drama", "Ecchi", "Fantasy", "Horror",
  "Mecha", "Music", "Mystery", "Psychological", "Romance",
  "Sci-Fi", "Slice of Life", "Sports", "Supernatural", "Thriller",
]

// Popular AniList content tags for quick picking — free-text covers the rest.
const POPULAR_TAGS = [
  "Time Loop", "Isekai", "School", "Vampires", "Zombies", "Cultivation",
  "Survival", "Revenge", "Office Lady", "Cooking", "Ghosts", "Memory Loss",
  "Body Swapping", "Battle Royale", "Archery", "Boxing", "Idol", "Trains",
]

// Explore opens on a random window each visit. The last window is remembered so
// two visits in a row never show the same titles.
const LAST_PAGE_KEY = "kuro:explore:last-page"
const MAX_PAGE = 30

function pickRandomPage(): number {
  const last = Number(sessionStorage.getItem(LAST_PAGE_KEY) ?? 0)
  let n = 1 + Math.floor(Math.random() * MAX_PAGE)
  if (n === last) n = (n % MAX_PAGE) + 1
  sessionStorage.setItem(LAST_PAGE_KEY, String(n))
  return n
}

export function ExplorePageInner() {
  // Window start for plain browsing: a random page picked after mount, so the
  // grid is never the same set twice. Pager numbers stay 1..10 and count from
  // this start instead of exposing it. null = not decided yet.
  const [base, setBase] = useState<number | null>(null)

  // All filter state lives in the URL (?type=&q=&genre=&tag=&page=) so the
  // browser back button restores the exact browse state — no reset to defaults.
  const searchParams = useSearchParams()
  const router = useRouter()
  const { titles: libraryTitles } = useLibrary()

  const rawType = searchParams.get("type") ?? "manga"
  const type: MediaType = ["manga", "manhwa", "light_novel"].includes(rawType)
    ? (rawType as MediaType)
    : "manga"
  const query = searchParams.get("q") ?? ""
  const genre = searchParams.getAll("genre")
  const tag = searchParams.get("tag")
  // A search or a filter chip is a deliberate narrow-down: those start at page
  // 1. Only plain browsing gets the random window.
  const filtered = Boolean(query) || genre.length > 0 || Boolean(tag)
  // Page numbers the visitor sees are relative: 1 is wherever this shuffle
  // started. Only the request uses the absolute AniList page.
  const relativePage = Math.max(1, Number(searchParams.get("page") ?? "1") || 1)
  const page: number | null = base === null ? null : base + relativePage - 1

  // Local input state only; committed to the URL on Enter / suggestion click.
  const [search, setSearch] = useState(query)
  const [items, setItems] = useState<ExploreItem[]>([])
  const [loading, setLoading] = useState(true)
  const [hasNext, setHasNext] = useState(false)
  const [totalPages, setTotalPages] = useState(1)

  function getPageList(current: number, total: number): (number | "...")[] {
    const span = Math.min(10, total)
    const start = Math.max(1, Math.min(current - 4, total - span + 1))
    return Array.from({ length: span }, (_, i) => start + i)
  }

  // Live suggestions while typing — mini preview cards above the grid.
  const [suggests, setSuggests] = useState<ExploreItem[]>([])
  const [suggestOpen, setSuggestOpen] = useState(false)
  const searchRef = useRef<HTMLDivElement>(null)

  // Genre/tag dropdowns stay component-local (transient UI, not worth a history entry).
  const [genreOpen, setGenreOpen] = useState(false)
  const genreRef = useRef<HTMLDivElement>(null)
  const [tagOpen, setTagOpen] = useState(false)
  const tagRef = useRef<HTMLDivElement>(null)

  // Shallow URL update — replaces the current history entry for filter tweaks,
  // so Back still exits the page rather than replaying every chip click.
  const setParams = (mutate: (p: URLSearchParams) => void) => {
    const params = new URLSearchParams(searchParams.toString())
    mutate(params)
    router.replace(`/dashboard/explore?${params.toString()}`, { scroll: false })
  }

  // Tabs are browse scope. Text search is global across all three types, so
  // switching tabs exits search mode (otherwise the tab highlight would lie).
  const setType = (t: MediaType) => {
    setSearch("")
    setParams((p) => {
      p.delete("q")
      if (t === "manga") p.delete("type")
      else p.set("type", t)
      p.delete("page")
    })
  }

  // Shuffle = jump to a different page, so the grid shows titles the visitor
  // has not seen instead of the same trending window.
  const shuffle = () => {
    setBase(pickRandomPage())
    setParams((p) => p.delete("page"))
  }

  const toggleGenre = (g: string) =>
    setParams((p) => {
      const next = p.getAll("genre").includes(g)
        ? p.getAll("genre").filter((x) => x !== g)
        : [...p.getAll("genre"), g]
      p.delete("genre")
      next.forEach((x) => p.append("genre", x))
      p.delete("page")
    })

  const clearGenres = () =>
    setParams((p) => {
      p.delete("genre")
      p.delete("page")
    })

  // Escape hatch for an empty filtered grid: clears the committed query and
  // every filter chip in one action (the pager is hidden on empty results).
  const resetFilters = () => {
    setSearch("")
    setParams((p) => {
      p.delete("q")
      p.delete("genre")
      p.delete("tag")
      p.delete("page")
    })
  }

  const setTag = (t: string | null) =>
    setParams((p) => {
      if (t) p.set("tag", t)
      else p.delete("tag")
      p.delete("page")
    })

  const commitSearch = () => {
    const params = new URLSearchParams(searchParams.toString())
    params.delete("page")
    if (search.trim()) params.set("q", search.trim())
    else params.delete("q")
    router.push(`/dashboard/explore?${params.toString()}`, { scroll: false })
  }

  const setPage = (n: number) => setParams((p) => p.set("page", String(n)))

  useEffect(() => {
    // sessionStorage is client-only, so the window can only be picked after
    // mount; SSR renders the skeleton for one frame. A search or a filter chip
    // needs real page numbers, so it starts at the top instead.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBase(filtered ? 1 : pickRandomPage())
  }, [filtered])

  const currentPage = relativePage

  useEffect(() => {
    if (page === null) return
    let alive = true
    setLoading(true)
    // Text search runs globally across manga/manhwa/LN so an LN title is not
    // hidden by the active browse tab's format filter.
    const params = new URLSearchParams({ type: query ? "all" : type, page: String(page) })
    if (query) params.set("search", query)
    genre.forEach((g) => params.append("genre", g))
    if (tag) params.set("tag", tag)
    fetch(`/api/explore?${params}`)
      .then((r) => r.json())
      .then((data) => {
        if (!alive) return
        const next: ExploreItem[] = data.items ?? []
        setItems(next)
        // Server pageInfo is authoritative (AniList returns hasNextPage and
        // lastPage). The length heuristic only covers fallback payloads.
        const hasMore: boolean =
          typeof data.pageInfo?.hasNextPage === "boolean"
            ? data.pageInfo.hasNextPage
            : next.length >= 20
        setHasNext(hasMore)
        if (filtered) {
          // Deliberate search/filter: AniList's page 1 pageInfo.lastPage is
          // inflated (it reports the global 5000 cap), so never trust the
          // total here. Use a small sliding window; hasNextPage disables Next
          // at the real end and the empty state offers a way back.
          setTotalPages(hasMore ? currentPage + 4 : currentPage)
        } else {
          // Random browse window: ten relative numbers, stop at the last page
          // we actually have.
          setTotalPages(hasMore ? currentPage + 9 : currentPage)
        }
      })
      .catch(() => alive && setItems([]))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [type, page, query, genre.join("|"), tag])

  // Close either dropdown when clicking outside of it.
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (genreOpen && genreRef.current && !genreRef.current.contains(e.target as Node)) {
        setGenreOpen(false)
      }
      if (tagOpen && tagRef.current && !tagRef.current.contains(e.target as Node)) {
        setTagOpen(false)
      }
      if (suggestOpen && searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSuggestOpen(false)
      }
    }
    document.addEventListener("mousedown", onDown)
    return () => document.removeEventListener("mousedown", onDown)
  }, [genreOpen, tagOpen, suggestOpen])

  // Debounced live suggestions (top 6) whenever the typed text changes.
  useEffect(() => {
    const q = search.trim()
    if (q.length < 2 || q === query) {
      setSuggestOpen(false)
      return
    }
    const t = setTimeout(() => {
      // Suggestions are global too: the search box is not scoped to the tab.
      fetch(`/api/explore?type=all&page=1&search=${encodeURIComponent(q)}`)
        .then((r) => r.json())
        .then((data) => {
          setSuggests((data.items ?? []).slice(0, 6))
          setSuggestOpen(true)
        })
        .catch(() => setSuggestOpen(false))
    }, 300)
    return () => clearTimeout(t)
  }, [search, type, query])

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight">Explore</h1>
      </div>

      {/* Type tabs + filters + search */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex rounded-lg border border-border p-0.5">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setType(t.key)}
              className={`rounded-md px-4 py-1.5 font-mono text-xs uppercase tracking-widest transition-colors ${
                type === t.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <button
          onClick={shuffle}
          disabled={loading}
          title="Shuffle: load a different set of titles"
          className="flex items-center gap-2 rounded-lg border border-border px-4 py-2 font-mono text-xs uppercase tracking-widest text-muted-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-40"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Shuffle
        </button>
        {/* Genres dropdown — AniList style multi-select */}
        <div className="relative" ref={genreRef}>
          <button
            onClick={() => setGenreOpen((o) => !o)}
            className={`flex items-center gap-2 rounded-lg border px-4 py-2 font-mono text-xs uppercase tracking-widest transition-colors ${
              genre.length > 0
                ? "border-primary text-primary"
                : "border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            Genres{genre.length > 0 && ` · ${genre.length}`}
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${genreOpen ? "rotate-180" : ""}`} />
          </button>
          {genreOpen && (
            <div className="absolute left-0 z-20 mt-2 w-64 rounded-lg border border-border bg-surface p-2 shadow-xl">
              <p className="px-2 pb-1 pt-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                Genres
              </p>
              <div className="max-h-64 overflow-y-auto">
                {GENRES.map((g) => {
                  const active = genre.includes(g)
                  return (
                    <button
                      key={g}
                      onClick={() => toggleGenre(g)}
                      className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm transition-colors ${
                        active ? "text-primary" : "text-muted-foreground hover:bg-surface-2 hover:text-foreground"
                      }`}
                    >
                      {g}
                      {active && <Check className="h-4 w-4" />}
                    </button>
                  )
                })}
              </div>
              {genre.length > 0 && (
                <button
                  onClick={clearGenres}
                  className="mt-1 w-full rounded-md border-t border-border px-2 py-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground hover:text-danger"
                >
                  Clear all
                </button>
              )}
            </div>
          )}
        </div>
        {/* Tag dropdown — single-select, free text + popular suggestions */}
        <div className="relative" ref={tagRef}>
          <button
            onClick={() => setTagOpen((o) => !o)}
            className={`flex items-center gap-2 rounded-lg border px-4 py-2 font-mono text-xs uppercase tracking-widest transition-colors ${
              tag
                ? "border-primary text-primary"
                : "border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {tag ? `Tag · ${tag}` : "Tag"}
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${tagOpen ? "rotate-180" : ""}`} />
          </button>
          {tagOpen && (
            <div className="absolute left-0 z-20 mt-2 w-64 rounded-lg border border-border bg-surface p-2 shadow-xl">
              <p className="px-2 pb-1 pt-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                Content tag (AniList)
              </p>
              <Input
                value={tag ?? ""}
                onChange={(e) => setTag(e.target.value || null)}
                placeholder="Type a tag…"
                className="mb-2 h-8 text-sm"
              />
              <div className="max-h-56 overflow-y-auto">
                {POPULAR_TAGS.filter((t) => t !== tag).map((t) => (
                  <button
                    key={t}
                    onClick={() => setTag(t)}
                    className="w-full rounded-md px-2 py-1.5 text-left text-sm text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
                  >
                    {t}
                  </button>
                ))}
              </div>
              {tag && (
                <button
                  onClick={() => setTag(null)}
                  className="mt-1 w-full rounded-md border-t border-border px-2 py-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground hover:text-danger"
                >
                  Clear tag
                </button>
              )}
            </div>
          )}
        </div>
        <div className="relative ml-auto w-full max-w-xs" ref={searchRef}>
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                setSuggestOpen(false)
                commitSearch()
              }
            }}
            placeholder="Search titles…"
            className="pl-9"
          />
          {/* Live suggestion preview — cover + title + score, click = detail */}
          {suggestOpen && suggests.length > 0 && (
            <div className="absolute right-0 z-20 mt-2 w-full min-w-80 rounded-lg border border-border bg-surface p-1.5 shadow-xl">
              <p className="px-2 pb-1 pt-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                Suggestions
              </p>
              {suggests.map((s) => {
                const match = findLibraryTitle(
                  libraryTitles,
                  [s.title, s.englishTitle],
                  s.mediaType
                )
                return (
                <Link
                  key={s.id}
                  href={`/dashboard/explore/${s.id}`}
                  onClick={() => setSuggestOpen(false)}
                  className="flex items-center gap-2.5 rounded-md px-2 py-1.5 transition-colors hover:bg-surface-2"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- external CDN cover */}
                  <img src={s.imageUrl} alt="" className="h-14 w-10 shrink-0 rounded object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm">{s.title}</p>
                    <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                      {s.score != null ? `${s.score}%` : "—"} · {s.mediaType ? TYPE_BADGE[s.mediaType] : (s.format ?? "?")}
                    </p>
                  </div>
                  {match && (
                    <span className={`inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-widest ${STATUS_META[match.status].colorClass}`}>
                      <Check className="h-2.5 w-2.5" strokeWidth={3} aria-hidden="true" />
                      {STATUS_META[match.status].label}
                    </span>
                  )}
                </Link>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-4 py-16 text-center">
          <p className="text-muted-foreground">No results.</p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {currentPage > 1 && (
              <button
                onClick={() => setPage(1)}
                className="rounded-md border border-border px-4 py-2 font-mono text-xs uppercase tracking-widest text-muted-foreground transition-colors hover:border-primary hover:text-primary"
              >
                Back to page 1
              </button>
            )}
            {filtered && (
              <button
                onClick={resetFilters}
                className="rounded-md border border-border px-4 py-2 font-mono text-xs uppercase tracking-widest text-muted-foreground transition-colors hover:border-primary hover:text-primary"
              >
                Clear search &amp; filters
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
          {items.map((item) => {
            // Fall back to the active browse tab type for sources whose
            // mapper does not return mediaType (global search always has it).
            const itemType = item.mediaType ?? (query ? undefined : type)
            const libraryTitle = findLibraryTitle(
              libraryTitles,
              [item.title, item.englishTitle],
              itemType
            )
            const statusMeta = libraryTitle ? STATUS_META[libraryTitle.status] : null
            return (
            <Link
              key={item.id}
              href={`/dashboard/explore/${item.id}`}
              title={statusMeta ? `Di library (${statusMeta.label})` : item.title}
              className={`group overflow-hidden rounded-lg border bg-surface transition-transform hover:-translate-y-0.5 ${libraryTitle ? "border-primary/70 ring-1 ring-primary/30" : "border-border"}`}
            >
              <div className="relative overflow-hidden bg-background">
                {/* eslint-disable-next-line @next/next/no-img-element -- external CDN cover */}
                <img src={item.imageUrl} alt={item.title} loading="lazy" className="w-full h-auto" />
                {query && item.mediaType && (
                  <span className="absolute left-1.5 top-1.5 rounded bg-background/85 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-widest text-primary backdrop-blur-sm">
                    {TYPE_BADGE[item.mediaType]}
                  </span>
                )}
                {statusMeta && (
                  <span className={`absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-widest shadow-sm ${statusMeta.colorClass}`}>
                    <Check className="h-2.5 w-2.5" strokeWidth={3.5} aria-hidden="true" />
                    {statusMeta.label}
                  </span>
                )}
              </div>
              <div className="p-2">
                <p className="truncate text-xs font-medium">{item.title}</p>
                <p className="truncate font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  {item.score != null ? `${item.score}%` : "—"}
                  {libraryTitle ? ` · Ch ${libraryTitle.current_chapter}` : ""}
                </p>
              </div>
            </Link>
            )
          })}
        </div>
      )}

      {/* Pagination — WestManga style numbered */}
      {!loading && items.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-1 pt-4">
          <button
            disabled={currentPage <= 1}
            onClick={() => setPage(currentPage - 1)}
            className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent"
            aria-label="Previous page"
          >
            «
          </button>

          {getPageList(currentPage, totalPages).map((p, i) =>
            p === "..." ? (
              <span key={`gap-${i}`} className="px-1.5 text-muted-foreground">
                …
              </span>
            ) : (
              <button
                key={p}
                onClick={() => setPage(p)}
                aria-current={p === currentPage ? "page" : undefined}
                className={`flex h-9 min-w-9 items-center justify-center rounded-md px-2.5 font-mono text-sm transition-colors ${
                  p === currentPage
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-surface hover:text-foreground"
                }`}
              >
                {p}
              </button>
            )
          )}

          <button
            disabled={!hasNext}
            onClick={() => setPage(currentPage + 1)}
            className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent"
            aria-label="Next page"
          >
            »
          </button>
        </div>
      )}
    </div>
  )
}
