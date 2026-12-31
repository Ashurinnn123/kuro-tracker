"use client"

import { useEffect, useState } from "react"
import { Loader2, Minus, Plus, Heart, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { useLibrary } from "@/components/library/library-provider"
import { useToast } from "@/components/ui/toast"
import type { MediaType, ReadingStatus } from "@/lib/types"

export interface AddDialogMedia {
  title: string
  imageUrl: string
  chapters: number | null
  volumes: number | null
  genres: string[]
  tags: string[]
}

interface FormState {
  media_type: MediaType
  status: ReadingStatus
  current_chapter: number
  total_chapters: number | null
  current_volume: number
  total_volumes: number | null
  rating: number | null
  notes: string
  is_favorite: boolean
}

const STATUS_OPTIONS: { value: ReadingStatus; label: string }[] = [
  { value: "reading", label: "Reading" },
  { value: "completed", label: "Completed" },
  { value: "want_to_read", label: "Want to Read" },
  { value: "on_hold", label: "On Hold" },
  { value: "dropped", label: "Dropped" },
]

export function AddToLibraryDialog({
  open,
  onOpenChange,
  media,
  mediaType,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  media: AddDialogMedia | null
  mediaType: MediaType
}) {
  const { addTitle } = useLibrary()
  const { toast } = useToast()
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState<FormState | null>(null)

  // Seed the form from the AniList record every time the dialog opens.
  useEffect(() => {
    if (open && media) {
      setForm({
        media_type: mediaType,
        status: "want_to_read",
        current_chapter: 0,
        total_chapters: media.chapters,
        current_volume: 0,
        total_volumes: media.volumes,
        rating: null,
        notes: "",
        is_favorite: false,
      })
    }
  }, [open, media, mediaType])

  if (!media) return null

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => (f ? { ...f, [key]: value } : f))

  const handleSubmit = async () => {
    if (!form || saving) return
    setSaving(true)
    try {
      // Completed = finished: snap progress to the last known chapter/volume,
      // mirroring the title-detail save logic.
      const completed = form.status === "completed"
      const currentChapter =
        completed && form.total_chapters ? form.total_chapters : form.current_chapter
      const currentVolume =
        completed && form.media_type === "light_novel" && form.total_volumes
          ? form.total_volumes
          : form.current_volume

      const ok = await addTitle({
        title: media.title,
        media_type: form.media_type,
        cover_url: media.imageUrl,
        total_chapters: form.total_chapters,
        current_chapter: currentChapter,
        total_volumes: form.total_volumes,
        current_volume: form.media_type === "light_novel" ? currentVolume : 0,
        status: form.status,
        rating: form.rating,
        notes: form.notes.trim() ? form.notes.trim() : null,
        genres: media.genres,
        tags: media.tags ?? [],
        is_favorite: form.is_favorite,
        started_at: null,
        completed_at: completed ? new Date().toISOString() : null,
      })
      if (ok) {
        toast(`"${media.title}" added to your library`)
        onOpenChange(false)
      }
    } finally {
      setSaving(false)
    }
  }

  const chapterStep = (delta: number) =>
    set("current_chapter", Math.max(0, (form?.current_chapter ?? 0) + delta))
  const volumeStep = (delta: number) =>
    set("current_volume", Math.max(0, (form?.current_volume ?? 0) + delta))

  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="max-h-[88vh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto">
        <div className="mb-4 flex items-start gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- external CDN cover */}
          <img
            src={media.imageUrl}
            alt=""
            className="h-20 w-14 shrink-0 self-start rounded-md border border-border object-cover"
          />
          <div className="min-w-0 flex-1">
            <DialogTitle className="font-serif text-xl italic">{media.title}</DialogTitle>
            <p className="mt-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              {form?.media_type.replace("_", " ")}
              {media.chapters ? ` · ${media.chapters} ch` : ""}
              {media.volumes ? ` · ${media.volumes} vol` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            disabled={saving}
            aria-label="Close"
            className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {form && (
          <div className="space-y-5">
            {/* Type + status */}
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  Type
                </label>
                <select
                  className="h-10 rounded-md border border-border bg-surface px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  value={form.media_type}
                  onChange={(e) => set("media_type", e.target.value as MediaType)}
                >
                  <option value="manga">Manga</option>
                  <option value="manhwa">Manhwa</option>
                  <option value="light_novel">Light Novel</option>
                </select>
              </div>
              <div className="grid gap-1.5">
                <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  Status
                </label>
                <select
                  className="h-10 rounded-md border border-border bg-surface px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  value={form.status}
                  onChange={(e) => set("status", e.target.value as ReadingStatus)}
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Progress */}
            <div className="space-y-2 rounded-md border border-border bg-background/40 p-3">
              <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                Progress
              </p>

              {form.media_type === "light_novel" && (
                <div className="flex items-center gap-2">
                  <span className="w-9 shrink-0 font-mono text-xs text-muted-foreground">Vol</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 shrink-0"
                    onClick={() => volumeStep(-1)}
                  >
                    <Minus className="h-4 w-4" />
                  </Button>
                  <Input
                    type="number"
                    min={0}
                    className="h-8 w-16 text-center"
                    value={form.current_volume}
                    onChange={(e) => {
                      const v = parseInt(e.target.value)
                      set("current_volume", isNaN(v) ? 0 : Math.max(0, v))
                    }}
                  />
                  <span className="w-12 shrink-0 text-sm text-muted-foreground">
                    / {form.total_volumes ?? "?"}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 shrink-0"
                    onClick={() => volumeStep(1)}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                  <Input
                    type="number"
                    min={0}
                    aria-label="Total volumes"
                    title="Total volumes"
                    className="ml-auto h-8 w-16 text-center text-xs"
                    value={form.total_volumes ?? ""}
                    placeholder="Total"
                    onChange={(e) =>
                      set("total_volumes", e.target.value ? parseInt(e.target.value) || null : null)
                    }
                  />
                </div>
              )}

              <div className="flex items-center gap-2">
                <span className="w-9 shrink-0 font-mono text-xs text-muted-foreground">Ch</span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-8 w-8 shrink-0"
                  onClick={() => chapterStep(-1)}
                >
                  <Minus className="h-4 w-4" />
                </Button>
                <Input
                  type="number"
                  min={0}
                  className="h-8 w-16 text-center"
                  value={form.current_chapter}
                  onChange={(e) => {
                    const v = parseInt(e.target.value)
                    set("current_chapter", isNaN(v) ? 0 : Math.max(0, v))
                  }}
                />
                <span className="w-12 shrink-0 text-sm text-muted-foreground">
                  / {form.total_chapters ?? "?"}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-8 w-8 shrink-0"
                  onClick={() => chapterStep(1)}
                >
                  <Plus className="h-4 w-4" />
                </Button>
                <Input
                  type="number"
                  min={0}
                  aria-label="Total chapters"
                  title="Total chapters"
                  className="ml-auto h-8 w-16 text-center text-xs"
                  value={form.total_chapters ?? ""}
                  placeholder="Total"
                  onChange={(e) =>
                    set("total_chapters", e.target.value ? parseInt(e.target.value) || null : null)
                  }
                />
              </div>
            </div>

            {/* Rating + favorite */}
            <div className="flex items-center gap-3">
              <div className="flex flex-1 items-center gap-2 rounded-md border border-border bg-surface px-3 py-2">
                <label
                  htmlFor="add-rating"
                  className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground"
                >
                  Rating
                </label>
                <Input
                  id="add-rating"
                  type="number"
                  min={0}
                  max={10}
                  step={0.1}
                  placeholder="–"
                  className="ml-auto h-7 w-16 text-center text-xs"
                  value={form.rating ?? ""}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value)
                    set(
                      "rating",
                      isNaN(v)
                        ? null
                        : Math.min(10, Math.max(0, Math.round(v * 10) / 10))
                    )
                  }}
                />
                <span className="text-xs text-muted-foreground">/ 10</span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-pressed={form.is_favorite}
                aria-label="Toggle favorite"
                className={`h-10 w-10 shrink-0 ${form.is_favorite ? "border-danger/50" : ""}`}
                onClick={() => set("is_favorite", !form.is_favorite)}
              >
                <Heart
                  className={`h-4 w-4 ${form.is_favorite ? "fill-danger text-danger" : ""}`}
                />
              </Button>
            </div>

            {/* Notes */}
            <div className="grid gap-1.5">
              <label
                htmlFor="add-notes"
                className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground"
              >
                Notes
              </label>
              <textarea
                id="add-notes"
                className="min-h-[80px] w-full rounded-md border border-border bg-surface px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                placeholder="Where you stopped, thoughts, …"
                value={form.notes}
                onChange={(e) => set("notes", e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
                Cancel
              </Button>
              <Button onClick={handleSubmit} disabled={saving} className="font-mono text-xs uppercase tracking-widest">
                {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
                Add to Library
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
