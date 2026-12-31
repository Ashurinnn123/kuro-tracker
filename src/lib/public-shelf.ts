// Public shelf data access. Shared by the /u/[username] page (server
// component) and /api/public-shelf/[username] so the page never self-fetches
// an absolute URL (that broke on Vercel where NEXT_PUBLIC_SITE_URL is unset
// and the fallback http://localhost:3000 points at the serverless instance).

import { createClient } from "@/lib/supabase/server"

export interface PublicShelfTitle {
  title: string
  media_type: string
  cover_url: string | null
  status: string
  rating: number | null
  genres: string[] | null
  total_chapters: number | null
  current_chapter: number | null
  total_volumes: number | null
  current_volume: number | null
  updated_at: string | null
}

export interface PublicShelf {
  name: string | null
  avatarUrl: string | null
  titles: PublicShelfTitle[]
}

// Shelf-safe columns only. Notes are deliberately absent.
const SAFE_COLUMNS =
  "title, media_type, cover_url, status, rating, genres, total_chapters, current_chapter, total_volumes, current_volume, updated_at"

export async function getPublicShelf(usernameRaw: string): Promise<PublicShelf | null> {
  const username = usernameRaw.trim().toLowerCase()
  if (!username || !/^[a-z0-9_]{1,30}$/.test(username)) return null

  const supabase = await createClient()

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, avatar_url, is_library_public")
    .eq("username", username)
    .maybeSingle()

  if (!profile || !profile.is_library_public) return null

  // Preferred path: the 0012 definer view (safe columns, public rows only).
  const view = await supabase
    .from("public_shelf_titles")
    .select(SAFE_COLUMNS)
    .eq("username", username)
    .order("updated_at", { ascending: false })

  if (!view.error) {
    return {
      name: profile.full_name,
      avatarUrl: profile.avatar_url,
      titles: (view.data ?? []) as PublicShelfTitle[],
    }
  }

  // Pre-0012 databases still run the old permissive titles policy. Selecting
  // only safe columns keeps the response identical until the migration runs.
  const legacy = await supabase
    .from("titles")
    .select(SAFE_COLUMNS)
    .eq("user_id", profile.id)
    .in("status", ["reading", "completed", "on_hold"])
    .order("updated_at", { ascending: false })

  if (legacy.error) {
    // Profile is public but the shelf query failed — surface an empty shelf
    // rather than a false "profile not found".
    return { name: profile.full_name, avatarUrl: profile.avatar_url, titles: [] }
  }

  return {
    name: profile.full_name,
    avatarUrl: profile.avatar_url,
    titles: (legacy.data ?? []) as PublicShelfTitle[],
  }
}
