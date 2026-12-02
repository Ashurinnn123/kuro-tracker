"use client"

import { useEffect, useRef } from "react"

declare global {
  interface Window {
    turnstile?: {
      render: (container: string | HTMLElement, options: Record<string, unknown>) => string
      reset: (widgetId: string) => void
    }
  }
}

/**
 * Renders nothing when NEXT_PUBLIC_TURNSTILE_SITE_KEY is unset. Falling back to
 * Cloudflare's public test key would show the "Hanya untuk pengujian" banner in production.
 */
export function Turnstile() {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
  const widgetRef = useRef<string | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!siteKey) return
    if (document.querySelector('script[src*="turnstile"]')) return
    const script = document.createElement("script")
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js"
    script.async = true
    script.defer = true
    document.head.appendChild(script)
  }, [siteKey])

  useEffect(() => {
    if (!siteKey) return

    const setToken = (token: string) => {
      const input = document.getElementById("cf-turnstile-response") as HTMLInputElement | null
      if (input) input.value = token
    }

    const renderWidget = () => {
      if (!window.turnstile || !containerRef.current) return
      if (widgetRef.current) {
        window.turnstile.reset(widgetRef.current)
        return
      }
      widgetRef.current = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        callback: setToken,
        "expired-callback": () => setToken(""),
      })
    }

    if (window.turnstile) {
      renderWidget()
      return
    }

    const checkTurnstile = setInterval(() => {
      if (!window.turnstile) return
      clearInterval(checkTurnstile)
      renderWidget()
    }, 100)
    return () => clearInterval(checkTurnstile)
  }, [siteKey])

  if (!siteKey) return null
  return <div ref={containerRef} className="flex justify-center" />
}