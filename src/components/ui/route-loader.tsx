import { Loader2 } from "lucide-react"

// Shared route-segment loading state (App Router loading.tsx boundaries).
export function RouteLoader({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-muted-foreground">
      <Loader2 className="h-7 w-7 animate-spin text-primary" />
      <p className="font-mono text-[11px] uppercase tracking-widest">{label}</p>
    </div>
  )
}
