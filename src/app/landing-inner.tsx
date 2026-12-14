import Link from "next/link"
import {
  BookOpen,
  ChevronRight,
  Layers,
  CheckCircle,
  Star,
  Zap,
  Bookmark,
  Search,
  ArrowUpRight,
} from "lucide-react"

const FEATURES: { icon: typeof BookOpen; head: string; body: string; foot: string }[] = [
  { icon: BookOpen, head: "Progress in one click", body: "Bump the chapter counter the second you finish a page. The dashboard remembers exactly where every title stopped.", foot: "1-click bump" },
  { icon: Layers, head: "Poster-style library", body: "Your shelf as a grid of covers. Filter by reading status, format, and rating without opening a single menu.", foot: "3 filters" },
  { icon: Star, head: "Ratings that match MAL", body: "Score anything from 1 to 10 with one decimal, shown as partial-fill stars. Same scale you already know.", foot: "scale 1-10" },
  { icon: Zap, head: "Live chapter sync", body: "Pulls the latest chapter count for ongoing series from MangaDex, with AniList as backup. One button, no manual lookup.", foot: "~5s per sync" },
  { icon: Bookmark, head: "Favorites stay visible", body: "Pin what matters; favorites surface at the top and get their own badge so they never sink in the pile.", foot: "always on top" },
  { icon: CheckCircle, head: "Local-first or cloud", body: "Works instantly without an account. Sign in and everything moves to your own Supabase-backed space.", foot: "RLS-isolated" },
]

// Ghost pill for the anchor links. Deliberately softer than the solid Get
// Started button: outline only, fills in on hover.
const NAV_PILL =
  "rounded-full border border-border/70 px-3 py-1.5 font-mono text-xs uppercase tracking-widest text-muted-foreground transition-colors hover:border-primary/60 hover:bg-surface hover:text-primary"

export default function LandingPageInner() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* ===== FLOATING PILL NAV ===== */}
      <header className="fixed inset-x-0 top-0 z-50 px-4 pt-4">
        <nav className="mx-auto grid max-w-5xl grid-cols-2 items-center rounded-full border border-border/70 bg-surface/80 px-4 py-3 backdrop-blur-md sm:px-6 md:grid-cols-3">
          <div className="flex min-w-0 items-center">
            <Link href="/" className="flex items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element -- static public asset */}
              <img src="/kuro-logo.jpg" alt="Kuro" className="h-9 w-9 rounded-md" />
            </Link>
          </div>

          {/* Anchor links need room; below md they overlapped the logo and CTA. */}
          <div className="hidden items-center justify-center gap-2 md:flex">
            {[
              { href: "#features", label: "Features" },
              { href: "#how-it-works", label: "How it Works" },
              { href: "#stats", label: "About" },
            ].map((l) => (
              <Link key={l.href} href={l.href} className={NAV_PILL}>
                {l.label}
              </Link>
            ))}
          </div>

          <div className="flex min-w-0 items-center justify-end gap-4">
            <Link
              href="/login"
              className="hidden whitespace-nowrap rounded-full border border-primary/40 px-3 py-1.5 font-mono text-xs uppercase tracking-widest text-primary transition-colors hover:bg-primary/10 sm:inline"
            >
              Log In
            </Link>
            <Link
              href="/signup"
              className="whitespace-nowrap rounded-full border border-white bg-white px-4 py-1.5 font-mono text-xs font-bold uppercase tracking-widest text-[#070e1c] transition-colors hover:bg-primary sm:px-5"
            >
              Get Started
            </Link>
          </div>
        </nav>
      </header>

      {/* ===== HERO ===== */}
      <section className="relative flex min-h-screen flex-col overflow-hidden">
        {/* Backdrop: halftone + glow + speed lines */}
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="halftone-bg absolute inset-0 opacity-25" />
          <div className="absolute inset-0" style={{ background: "radial-gradient(ellipse 75% 55% at 68% 12%, rgb(96 165 250 / 0.14), transparent)" }} />
          <div className="speed-lines absolute inset-y-0 right-0 w-1/2 opacity-70 [mask-image:linear-gradient(to_left,black,transparent)]" />
          <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-background to-transparent" />
        </div>

        <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-6 pb-24 pt-36 text-center">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-border/70 bg-surface/50 px-4 py-1.5 backdrop-blur">
            <span className="h-2 w-2 animate-pulse rounded-full bg-primary" />
            <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
              Manga · Manhwa · Light Novels
            </span>
          </div>

          <h1 className="mt-8 font-serif text-5xl font-light italic leading-[1.08] tracking-tight sm:text-7xl lg:text-8xl">
            Read. Track.
            <br />
            <span className="text-glow font-bold text-primary">Master.</span>
          </h1>

          <p className="mt-8 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            A distraction-free home for everything you read.
            <br />
            Your progress, favorites, and ratings, all on one shelf.
          </p>

          <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row">
            <Link
              href="/dashboard"
              className="group inline-flex items-center gap-2 rounded-full bg-primary px-8 py-4 font-mono text-sm font-bold uppercase tracking-widest text-primary-foreground shadow-[0_0_20px_rgb(96_165_250/0.35)] transition-colors hover:bg-primary-strong"
            >
              Start Reading
              <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center rounded-full border border-border px-8 py-4 font-mono text-sm font-bold uppercase tracking-widest transition-colors hover:border-primary hover:text-primary"
            >
              I have an account
            </Link>
          </div>
        </div>
      </section>

      {/* ===== FEATURES ===== */}
      <section id="features" className="py-24">
        <div className="mx-auto max-w-6xl px-4">
          <div className="text-center">
            <h2 className="mx-auto max-w-2xl font-serif text-3xl italic leading-tight sm:text-4xl">
              Everything you need to keep reading,{" "}
              <span className="text-primary">nothing you don&apos;t</span>
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
              Five things, done properly. No feed to doomscroll, no social layer, no ads between you and your shelf.
            </p>
          </div>

          <div className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.head} className="group flex flex-col gap-4 rounded-2xl border border-border/60 bg-surface p-8 transition-colors hover:border-primary/60">
                <div className="flex h-12 w-12 items-center justify-center rounded-full border border-border/60 bg-background text-primary">
                  <f.icon className="h-5 w-5" />
                </div>
                <h3 className="font-serif text-xl">{f.head}</h3>
                <p className="flex-grow text-sm leading-relaxed text-muted-foreground">{f.body}</p>
                <p className="border-t border-border/50 pt-4 font-mono text-[11px] uppercase tracking-widest text-primary">
                  {f.foot}
                </p>
              </div>
            ))}
          </div>

          {/* Proof: Trust */}
          <div className="mt-24 max-w-2xl">
            <p className="font-mono text-xs uppercase tracking-[0.3em] text-primary">Trust</p>
            <h3 className="mt-3 font-serif text-2xl italic leading-snug sm:text-3xl">Your library, locked down.</h3>
            <ul className="mt-6 space-y-4 text-sm leading-relaxed text-muted-foreground">
              <li className="flex gap-3"><CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />Row-level security scopes every query to your user id at the database level, not hidden by the UI.</li>
              <li className="flex gap-3"><CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />Guest data never leaves the browser until you sign in.</li>
              <li className="flex gap-3"><CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />No tracking scripts, no ads, completely sovereign.</li>
            </ul>
          </div>

          {/* Proof: Speed */}
          <div className="mt-16 grid items-center gap-12 lg:grid-cols-2">
            <div className="order-last overflow-hidden rounded-2xl border border-border/60 bg-surface p-1 shadow-2xl lg:order-first">
              <div className="flex items-center gap-2 border-b border-border/60 bg-background/60 px-4 py-3 lg:hidden">
                <span className="h-3 w-3 rounded-full bg-danger/80" />
                <span className="h-3 w-3 rounded-full bg-gold/80" />
                <span className="h-3 w-3 rounded-full bg-primary/80" />
                <span className="ml-2 font-mono text-[11px] text-muted-foreground">sync.log</span>
              </div>
              <div className="space-y-2.5 p-6 font-mono text-xs">
                {[["Eleceed", "414", "42ms"], ["Solo Leveling", "179", "38ms"], ["One Piece", "1158", "51ms"]].map(([name, ch, ms]) => (
                  <div key={name} className="flex items-center justify-between rounded-lg border border-border/50 px-3 py-2">
                    <span className="text-foreground">{name}</span>
                    <span className="text-muted-foreground">ch. {ch}</span>
                    <span className="text-emerald-500">{ms}</span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.3em] text-primary">Speed</p>
              <h3 className="mt-3 font-serif text-2xl italic leading-snug sm:text-3xl">Sync answers before doubt settles</h3>
              <ul className="mt-6 space-y-4 text-sm leading-relaxed text-muted-foreground">
                <li className="flex gap-3"><CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />Latest-chapter sync resolves via DNS-over-HTTPS with pinned SNI, so ISP-level interference can&apos;t stall it.</li>
                <li className="flex gap-3"><CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />MangaDex first, AniList fallback; the resolved IP is cached after the first call.</li>
                <li className="flex gap-3"><CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />Cover search and metadata come from a single GraphQL round-trip.</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ===== CARA KERJA ===== */}
      <section id="how-it-works" className="py-24">
        <div className="mx-auto max-w-6xl px-4">
          <div className="text-center">
            <p className="font-mono text-xs uppercase tracking-[0.3em] text-primary">Cara Kerja</p>
            <h2 className="mx-auto max-w-2xl font-serif text-3xl italic leading-tight sm:text-4xl">
              Track your reading, <span className="text-primary">effortlessly</span>
            </h2>
          </div>
          <div className="mt-14 grid gap-5 md:grid-cols-3">
            <div className="group flex flex-col gap-4 rounded-2xl border border-border/60 bg-surface p-8 transition-colors hover:border-primary/60">
              <div className="flex h-12 w-12 items-center justify-center rounded-full border border-border/60 bg-background text-primary">
                <Search className="h-5 w-5" />
              </div>
              <h3 className="font-serif text-xl">1. Cari</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">Temukan manga, manhwa, atau light novel favorit lewat pencarian atau jelajahi koleksi.</p>
            </div>
            <div className="group flex flex-col gap-4 rounded-2xl border border-border/60 bg-surface p-8 transition-colors hover:border-primary/60">
              <div className="flex h-12 w-12 items-center justify-center rounded-full border border-border/60 bg-background text-primary">
                <BookOpen className="h-5 w-5" />
              </div>
              <h3 className="font-serif text-xl">2. Baca</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">Selesai satu chapter? Klik sekali untuk update progress. Dashboard langsung ingat.</p>
            </div>
            <div className="group flex flex-col gap-4 rounded-2xl border border-border/60 bg-surface p-8 transition-colors hover:border-primary/60">
              <div className="flex h-12 w-12 items-center justify-center rounded-full border border-border/60 bg-background text-primary">
                <CheckCircle className="h-5 w-5" />
              </div>
              <h3 className="font-serif text-xl">3. Track</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">Pantau seluruh library dengan filter status, format, dan rating. Semua dalam satu rak.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ===== STATS BAND ===== */}
      <section id="stats" className="border-y border-border/50 py-14">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 text-center md:grid-cols-3 md:divide-x md:divide-border/50">
          <div className="flex flex-col gap-2">
            <p className="font-serif text-5xl font-light italic text-primary">1-Click</p>
            <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Update Tracking</p>
          </div>
          <div className="flex flex-col gap-2 md:px-8">
            <p className="font-serif text-5xl font-light italic text-primary">90/min</p>
            <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">API Rate Limit</p>
          </div>
          <div className="flex flex-col gap-2 md:px-8">
            <p className="font-serif text-5xl font-light italic text-primary">0</p>
            <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Configuration Required</p>
          </div>
        </div>
      </section>

      {/* ===== ADALINE-STYLE FOOTER ===== */}
      <footer className="relative mt-12 overflow-hidden border-t border-border/60 bg-gradient-to-b from-background via-surface/40 to-background pt-20 pb-12">
        {/* Glow & starfield-like ambient background */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-96 opacity-30"
          style={{
            background: "radial-gradient(circle at 50% 0%, rgba(96, 165, 250, 0.25) 0%, transparent 70%)",
          }}
          aria-hidden="true"
        />

        <div className="relative mx-auto max-w-6xl px-4">
          {/* CTA Banner Section */}
          <div className="flex flex-col items-center justify-center text-center pb-20">
            <h2 className="font-serif text-4xl sm:text-6xl lg:text-7xl font-light italic tracking-tight text-foreground max-w-3xl">
              Track your reading journey now.
            </h2>
            <p className="mt-4 max-w-lg text-sm text-muted-foreground sm:text-base">
              Organize your shelf, update progress in one click, and discover new titles effortlessly.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <Link
                href="/signup"
                className="inline-flex h-11 items-center justify-center rounded-full bg-primary px-7 font-mono text-xs font-semibold uppercase tracking-wider text-primary-foreground transition-all hover:opacity-90 hover:shadow-lg hover:shadow-primary/20"
              >
                Get Started
              </Link>
              <Link
                href="/dashboard/explore"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-border/80 bg-surface/60 px-6 font-mono text-xs uppercase tracking-wider text-muted-foreground transition-colors hover:border-primary/60 hover:text-foreground"
              >
                <span>Browse Explore</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* Links Grid */}
          <div className="grid grid-cols-2 gap-8 border-t border-border/50 pt-12 md:grid-cols-4 lg:gap-12">
            {/* Brand column */}
            <div className="col-span-2 md:col-span-1 flex flex-col gap-4">
              <Link href="/" className="flex items-center gap-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/kuro-logo.jpg" alt="Kuro" className="h-8 w-8 rounded-md" />
                <span className="font-serif text-xl italic font-medium">Kuro</span>
              </Link>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Self-hosted tracking dashboard for manga, manhwa, and light novel readers.
              </p>
            </div>

            {/* Product */}
            <div className="flex flex-col gap-3">
              <p className="font-mono text-[11px] uppercase tracking-widest text-foreground font-semibold">Product</p>
              <ul className="flex flex-col gap-2.5 text-xs text-muted-foreground">
                <li>
                  <Link href="/dashboard/explore" className="transition-colors hover:text-primary">Explore Titles</Link>
                </li>
                <li>
                  <Link href="/dashboard/library" className="transition-colors hover:text-primary">Personal Library</Link>
                </li>
                <li>
                  <Link href="/login" className="transition-colors hover:text-primary">Cloud Sync</Link>
                </li>
              </ul>
            </div>

            {/* Sources / Metadata */}
            <div className="flex flex-col gap-3">
              <p className="font-mono text-[11px] uppercase tracking-widest text-foreground font-semibold">Data Sources</p>
              <ul className="flex flex-col gap-2.5 text-xs text-muted-foreground">
                <li>
                  <a href="https://kitsu.io" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 transition-colors hover:text-primary">
                    Kitsu API <ArrowUpRight className="h-3 w-3" />
                  </a>
                </li>
                <li>
                  <a href="https://mangadex.org" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 transition-colors hover:text-primary">
                    MangaDex <ArrowUpRight className="h-3 w-3" />
                  </a>
                </li>
                <li>
                  <a href="https://anilist.co" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 transition-colors hover:text-primary">
                    AniList <ArrowUpRight className="h-3 w-3" />
                  </a>
                </li>
              </ul>
            </div>

            {/* Project */}
            <div className="flex flex-col gap-3">
              <p className="font-mono text-[11px] uppercase tracking-widest text-foreground font-semibold">Repository</p>
              <ul className="flex flex-col gap-2.5 text-xs text-muted-foreground">
                <li>
                  <a
                    href="https://github.com/Ashurinnn123/kuro-tracker"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 transition-colors hover:text-primary"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5"><path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/></svg>
                    <span>GitHub Source</span>
                  </a>
                </li>
                <li>
                  <span className="font-mono text-[11px] text-muted-foreground">Next.js 16 • Tailwind v4</span>
                </li>
                <li>
                  <span className="font-mono text-[11px] text-muted-foreground">Supabase PostgreSQL</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Bottom sub-footer */}
          <div className="mt-12 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-border/40 pt-6 text-xs text-muted-foreground font-mono">
            <p>&copy; {new Date().getFullYear()} Kuro. Open-source reader companion.</p>
            <div className="flex items-center gap-2 text-[11px]">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>All Systems Operational</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
