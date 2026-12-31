"use client"

import { use, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, Loader2, Plus, Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useLibrary } from "@/components/library/library-provider"
import { MediaType } from "@/lib/types"
import { AddToLibraryDialog } from "./add-to-library-dialog"
import { findLibraryTitle } from "@/lib/library-match"
import { STATUS_META } from "@/lib/constants"

interface ExploreMedia {
  id: number
  title: string
  englishTitle?: string | null
  mediaType?: MediaType
  imageUrl: string
  bannerUrl: string | null
  description: string | null
  score: number | null
  format: string | null
  chapters: number | null
  volumes: number | null
  genres: string[]
  tags: string[]
  status: string | null
  countryOfOrigin?: string | null
}

interface Detail extends ExploreMedia {
  recommendations: ExploreMedia[]
  relations: (ExploreMedia & { relation: string })[]
}

const RELATION_LABEL: Record<string, string> = {
  SEQUEL: "Sequel",
  PREQUEL: "Prequel",
  SIDE_STORY: "Side Story",
  SPIN_OFF: "Spin-off",
}

// Map source format/country → Kuro media type for the Add flow.
function inferMediaType(m: ExploreMedia): MediaType {
  const f = (m.format ?? "").toLowerCase()
  if (f === "novel") return "light_novel"
  if (f === "manhwa" || f === "manhua" || m.countryOfOrigin === "KR" || m.countryOfOrigin === "CN") return "manhwa"
  return "manga"
}

export default function ExploreDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const router = useRouter()
  const { titles, isLoading: libLoading } = useLibrary()

  const [media, setMedia] = useState<Detail | null>(null)
  const [loading, setLoading] = useState(true)
  const [addOpen, setAddOpen] = useState(false)

  useEffect(() => {
    let alive = true
    setLoading(true)
    fetch(`/api/explore?id=${encodeURIComponent(id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => alive && setMedia(data))
      .catch(() => alive && setMedia(null))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [id])

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (!media) {
    return (
      <div className="flex h-full flex-col items-center justify-center space-y-4">
        <p className="text-muted-foreground">Title not found on AniList.</p>
        <Button onClick={() => router.push("/dashboard/explore")}>Back to Explore</Button>
      </div>
    )
  }

  const inferred = inferMediaType(media)
  // Normalized exact match (case/punctuation/accent insensitive, romaji + english)
  const libraryTitle = findLibraryTitle(titles, [media.title, media.englishTitle], inferred)
  const libraryStatus = libraryTitle ? STATUS_META[libraryTitle.status].label : null

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-12">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => router.back()}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="min-w-0 flex-1 truncate font-serif text-2xl italic tracking-tight">{media.title}</h1>
        {libraryTitle ? (
          <Button
            onClick={() => router.push(`/dashboard/library/titles/${libraryTitle.id}`)}
            variant="outline"
            className="border-primary/60 font-mono text-xs uppercase tracking-widest text-primary hover:border-primary"
            title={`Buka di Library (${libraryStatus})`}
          >
            <Check className="mr-1 h-4 w-4" /> In Library · {libraryStatus}
          </Button>
        ) : (
          <Button
            onClick={() => setAddOpen(true)}
            disabled={libLoading}
            className="font-mono text-xs uppercase tracking-widest"
          >
            <Plus className="mr-1 h-4 w-4" /> Add to Library
          </Button>
        )}
      </div>

      {/* Banner + info */}
      <div className="overflow-hidden rounded-xl border border-border bg-surface">
        {media.bannerUrl && (
          <div className="relative h-36 w-full sm:h-48">
            {/* eslint-disable-next-line @next/next/no-img-element -- external CDN banner */}
            <img src={media.bannerUrl} alt="" className="w-full h-full object-cover" />
          </div>
        )}
        <div className={`flex flex-col gap-5 p-5 sm:flex-row ${media.bannerUrl ? "" : "pt-6"}`}>
          <div className="w-32 shrink-0 self-start overflow-hidden rounded-lg border border-border/70 bg-background">
            {/* eslint-disable-next-line @next/next/no-img-element -- external CDN cover */}
            <img src={media.imageUrl} alt={media.title} className="aspect-[2/3] w-full object-cover" />
          </div>
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap gap-x-5 gap-y-1 font-mono text-xs uppercase tracking-widest text-muted-foreground">
              {media.score != null && (
                <span>
                  Score <span className="text-primary">{media.score}%</span>
                </span>
              )}
              {media.chapters != null && <span>{media.chapters} chapters</span>}
              {media.volumes != null && <span>{media.volumes} volumes</span>}
              {media.status && <span>{media.status.replace(/_/g, " ").toLowerCase()}</span>}
            </div>
            {media.genres.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {media.genres.map((g) => (
                  <Link
                    key={g}
                    href={`/dashboard/explore?type=${inferred}&genre=${encodeURIComponent(g)}`}
                    className="rounded-full border border-border px-2.5 py-0.5 text-xs text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                  >
                    {g}
                  </Link>
                ))}
              </div>
            )}
            {media.tags.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {media.tags.slice(0, 8).map((t) => (
                  <Link
                    key={t}
                    href={`/dashboard/explore?type=${inferred}&tag=${encodeURIComponent(t)}`}
                    className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground transition-colors hover:bg-primary/20 hover:text-primary"
                  >
                    {t}
                  </Link>
                ))}
              </div>
            )}
            {media.description && (
              <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                {media.description}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Related (sequel / prequel / side story / spin-off) */}
      {media.relations.length > 0 && (
        <section className="space-y-3">
          <h2 className="border-b-2 border-primary pb-1 font-serif text-lg italic tracking-tight">Related Titles</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
            {media.relations.map((rel) => {
              const relMatch = findLibraryTitle(
                titles,
                [rel.title, rel.englishTitle],
                rel.mediaType ?? inferMediaType(rel)
              )
              const relStatus = relMatch ? STATUS_META[relMatch.status] : null
              return (
              <Link
                key={`${rel.relation}-${rel.id}`}
                href={`/dashboard/explore/${rel.id}`}
                className={`group overflow-hidden rounded-lg border bg-surface transition-transform hover:-translate-y-0.5 ${relMatch ? "border-primary/70 ring-1 ring-primary/30" : "border-border"}`}
              >
                <div className="relative overflow-hidden bg-background">
                  {/* eslint-disable-next-line @next/next/no-img-element -- external CDN cover */}
                  <img src={rel.imageUrl} alt={rel.title} loading="lazy" className="w-full h-auto" />
                  {relStatus && (
                    <span className={`absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-widest shadow-sm ${relStatus.colorClass}`}>
                      <Check className="h-2.5 w-2.5" strokeWidth={3.5} aria-hidden="true" />
                      {relStatus.label}
                    </span>
                  )}
                </div>
                <div className="p-2">
                  <p className="truncate text-xs font-medium">{rel.title}</p>
                  <p className="font-mono text-[10px] uppercase tracking-widest text-primary">
                    {RELATION_LABEL[rel.relation] ?? rel.relation}
                  </p>
                </div>
              </Link>
              )
            })}
          </div>
        </section>
      )}

      {/* Recommendations */}
      {media.recommendations.length > 0 && (
        <section className="space-y-3">
          <h2 className="border-b-2 border-primary pb-1 font-serif text-lg italic tracking-tight">Recommended</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
            {media.recommendations.map((rec) => {
              const recMatch = findLibraryTitle(
                titles,
                [rec.title, rec.englishTitle],
                rec.mediaType ?? inferMediaType(rec)
              )
              const recStatus = recMatch ? STATUS_META[recMatch.status] : null
              return (
              <Link
                key={rec.id}
                href={`/dashboard/explore/${rec.id}`}
                className={`group overflow-hidden rounded-lg border bg-surface transition-transform hover:-translate-y-0.5 ${recMatch ? "border-primary/70 ring-1 ring-primary/30" : "border-border"}`}
              >
                <div className="relative overflow-hidden bg-background">
                  {/* eslint-disable-next-line @next/next/no-img-element -- external CDN cover */}
                  <img src={rec.imageUrl} alt={rec.title} loading="lazy" className="w-full h-auto" />
                  {recStatus && (
                    <span className={`absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-widest shadow-sm ${recStatus.colorClass}`}>
                      <Check className="h-2.5 w-2.5" strokeWidth={3.5} aria-hidden="true" />
                      {recStatus.label}
                    </span>
                  )}
                </div>
                <div className="p-2">
                  <p className="truncate text-xs font-medium">{rec.title}</p>
                  <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                    {rec.score != null ? `${rec.score}%` : "—"}
                    {recMatch ? ` · Ch ${recMatch.current_chapter}` : ""}
                  </p>
                </div>
              </Link>
              )
            })}
          </div>
        </section>
      )}

      <AddToLibraryDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        media={media}
        mediaType={inferred}
      />
    </div>
  )
}
