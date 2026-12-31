"use client"

// Persisted chapter-update notifications.
//
// Detection is client-driven (no service-role key / cron in this project):
// once per device every 6h, for up to 12 "reading" titles, ask
// /api/latest-chapter for the current latest chapter. The first successful
// check only stores a baseline (last_checked_chapter); a later increase
// creates a notifications row. Read state lives in Postgres (RLS-scoped), so
// the bell dot and "mark all read" survive refresh and follow the account.
//
// The Supabase client is created lazily inside effects/callbacks, NEVER during
// render: Next prerenders client pages at build time, and a project without
// NEXT_PUBLIC_SUPABASE_* env would crash the build if createClient() ran in a
// useState initializer.

import { useCallback, useEffect, useRef, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import type { AppNotification, Title } from "@/lib/types"

const THROTTLE_MS = 6 * 60 * 60 * 1000
const MAX_TITLES = 12

function throttleKey(uid: string) {
  return `kuro:chapter-check:${uid}`
}

type BrowserClient = ReturnType<typeof createClient>

export function useChapterNotifications(titles: Title[]) {
  const clientRef = useRef<BrowserClient | null>(null)
  const getClient = useCallback((): BrowserClient => {
    if (!clientRef.current) clientRef.current = createClient()
    return clientRef.current
  }, [])

  const [userId, setUserId] = useState<string | null>(null)
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [ready, setReady] = useState(false)
  const [checking, setChecking] = useState(false)
  const runningRef = useRef(false)

  const load = useCallback(async (uid: string) => {
    const supabase = getClient()
    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", uid)
      .order("created_at", { ascending: false })
      .limit(30)
    if (!error && data) setNotifications(data as AppNotification[])
    setReady(true)
  }, [getClient])

  useEffect(() => {
    let alive = true
    getClient()
      .auth.getUser()
      .then(({ data: { user } }) => {
        if (!alive) return
        setUserId(user?.id ?? null)
        if (user) void load(user.id)
        else setReady(true)
      })
    return () => {
      alive = false
    }
  }, [getClient, load])

  const markAllRead = useCallback(async () => {
    if (!userId) return
    const supabase = getClient()
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })))
    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", userId)
      .eq("is_read", false)
    if (error) void load(userId) // revert on failure
  }, [getClient, userId, load])

  const markOneRead = useCallback(async (id: string) => {
    const supabase = getClient()
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)))
    await supabase.from("notifications").update({ is_read: true }).eq("id", id)
  }, [getClient])

  const checkForUpdates = useCallback(async (force = false) => {
    if (!userId || runningRef.current) return
    const supabase = getClient()
    try {
      const raw = window.localStorage.getItem(throttleKey(userId))
      const last = raw ? Number(raw) : 0
      if (!force && last && Date.now() - last < THROTTLE_MS) return
    } catch {
      // storage unavailable — run anyway
    }

    runningRef.current = true
    setChecking(true)
    try {
      // Stamp the throttle up front so a failed run does not hammer the API
      // on every remount; the 6h window naturally retries later.
      try {
        window.localStorage.setItem(throttleKey(userId), String(Date.now()))
      } catch {}

      const targets = titles.filter((t) => t.status === "reading").slice(0, MAX_TITLES)

      for (const t of targets) {
        try {
          const res = await fetch("/api/latest-chapter", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title: t.title }),
          })
          if (!res.ok) continue
          const data = await res.json()
          const remote: number | null =
            typeof data?.chapters === "number" && Number.isFinite(data.chapters)
              ? Math.floor(data.chapters)
              : null
          if (remote == null || remote <= 0) continue

          const baseline = t.last_checked_chapter ?? null

          if (baseline == null) {
            // First check: establish baseline without notifying.
            await supabase
              .from("titles")
              .update({ last_checked_chapter: remote, last_checked_at: new Date().toISOString() })
              .eq("id", t.id)
            continue
          }

          if (remote > baseline) {
            await supabase.from("notifications").insert({
              user_id: userId,
              title_id: t.id,
              type: "chapter",
              title: t.title,
              body: `New chapter available — Ch. ${remote}`,
              chapter: remote,
              link: `/dashboard/library/titles/${t.id}`,
            })
            await supabase
              .from("titles")
              .update({ last_checked_chapter: remote, last_checked_at: new Date().toISOString() })
              .eq("id", t.id)
          }
        } catch {
          // One title failing must not abort the whole check.
        }
        // Gentle spacing against the per-user rate limiter.
        await new Promise((r) => setTimeout(r, 350))
      }

      await load(userId)
    } finally {
      runningRef.current = false
      setChecking(false)
    }
  }, [getClient, titles, userId, load])

  // Auto-check shortly after the library arrives (throttled internally).
  useEffect(() => {
    if (userId && titles.length > 0) {
      const id = setTimeout(() => void checkForUpdates(false), 2500)
      return () => clearTimeout(id)
    }
  }, [userId, titles.length, checkForUpdates])

  const unreadCount = notifications.filter((n) => !n.is_read).length

  return {
    notifications,
    unreadCount,
    ready,
    checking,
    checkForUpdates,
    markAllRead,
    markOneRead,
  }
}
