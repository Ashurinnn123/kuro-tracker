"use client"

// Route-level error boundary for the whole app. Keeps the dark theme tokens
// (it renders inside the root layout) and offers a real recovery action
// instead of Next's default unstyled error page.
import { useEffect } from "react"
import { Button } from "@/components/ui/button"

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    // Keep the technical detail in the console; the UI shows a generic message.
    console.error("Route error:", error)
  }, [error])

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="font-mono text-[11px] uppercase tracking-widest text-danger">
        Something went wrong
      </p>
      <h2 className="font-serif text-2xl italic tracking-tight sm:text-3xl">
        This page could not be loaded
      </h2>
      <p className="max-w-md text-sm text-muted-foreground">
        An unexpected error occurred. Your library and saved data are safe — try again, or head
        back to the dashboard.
        {error.digest ? (
          <span className="mt-2 block font-mono text-[10px] uppercase tracking-widest opacity-70">
            ref: {error.digest}
          </span>
        ) : null}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
        <Button onClick={reset}>Try again</Button>
        <Button variant="outline" onClick={() => window.location.assign("/dashboard")}>
          Back to dashboard
        </Button>
      </div>
    </div>
  )
}
