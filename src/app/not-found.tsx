import Link from "next/link"

// Root 404 for unmatched URLs. Renders inside the root layout (theme + fonts).
export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-primary">404</p>
      <h1 className="font-serif text-3xl italic tracking-tight sm:text-4xl">Page not found</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        The page you are looking for does not exist or may have been moved.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 font-mono text-xs uppercase tracking-widest text-primary-foreground transition-opacity hover:opacity-90"
        >
          Dashboard
        </Link>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-4 py-2 font-mono text-xs uppercase tracking-widest transition-colors hover:bg-surface-2"
        >
          Back home
        </Link>
      </div>
    </div>
  )
}
