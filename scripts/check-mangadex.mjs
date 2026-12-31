// Runnable self-check for MangaDex exact-title resolution.
// Why: blind first-hit matching linked "Naruto" to "Renge to Naruto!" and
// "Sousou no Frieren" to its Betsutan spin-off (chapter 3 vs 145).
// Run: node scripts/check-mangadex.mjs  (Node >= 22.6; type stripping is stable on 24+)
import assert from "node:assert/strict"
import { pickExactMangaDex } from "../src/lib/mangadex.ts"

// Minimal MangaDexManga fixture: main title in `title`, aliases in `altTitles`.
const md = (id, main, alts = []) => ({
  id,
  attributes: {
    title: { "ja-ro": main },
    altTitles: alts.map((t) => ({ en: t })),
  },
})

const FRIEREN_MAIN = "b0b721ff-c388-4486-aa0f-c2b0bb321512"
const FRIEREN_BETSU = "64a93898-3c15-4285-b304-3f23a6d825c6"
const NARUTO_REAL = "6b1eb93e-473a-4ab3-9922-1a66d2a29a4a"
const NARUTO_SPIN = "275c3ee8-0000-0000-0000-000000000000"
const SOLO_PARENT = "32d76d19-8a05-4db0-9fc2-e0b0648fe9d0"
const SOLO_RAGNAROK = "ade0306c-0000-0000-0000-000000000000"

const cases = [
  {
    name: "Frieren romaji picks parent over Betsutan spin-off",
    query: "Sousou no Frieren",
    want: FRIEREN_MAIN,
    hits: [
      md(FRIEREN_BETSU, "Sousou no Frieren: Betsutan", ["Frieren: Beyond Journey's End—Prelude"]),
      md(FRIEREN_MAIN, "Sousou no Frieren", ["Frieren: Beyond Journey's End", "葬送のフリーレン"]),
    ],
  },
  {
    name: "Frieren English title matches parent via alt",
    query: "Frieren: Beyond Journey's End",
    want: FRIEREN_MAIN,
    hits: [
      md(FRIEREN_BETSU, "Sousou no Frieren: Betsutan", ["Frieren: Beyond Journey's End—Prelude: The Manga"]),
      md(FRIEREN_MAIN, "Sousou no Frieren", ["Frieren: Beyond Journey's End"]),
    ],
  },
  {
    name: "Trailing punctuation does not break exact match",
    query: "Sousou no Frieren!",
    want: FRIEREN_MAIN,
    hits: [md(FRIEREN_MAIN, "Sousou no Frieren")],
  },
  {
    name: "Naruto skips the Renge spin-off and finds the real entry",
    query: "Naruto",
    want: NARUTO_REAL,
    hits: [
      md(NARUTO_SPIN, "Renge to Naruto!"),
      md("a787b10a-0000-0000-0000-000000000000", "Naruto (Official Colored)"),
      md(NARUTO_REAL, "Naruto"),
    ],
  },
  {
    name: "Solo Leveling picks the parent, not Ragnarok",
    query: "Solo Leveling",
    want: SOLO_PARENT,
    hits: [
      md(SOLO_RAGNAROK, "Na Honjaman Level Up: Ragnarok", ["Solo Leveling: Ragnarok"]),
      md(SOLO_PARENT, "Na Honjaman Level-Up", ["Solo Leveling", "Ore dake Level Up na Ken"]),
    ],
  },
  {
    name: "No exact title returns null (caller decides fallback)",
    query: "Totally Unknown Series",
    want: null,
    hits: [md("x", "Renge to Naruto!")],
  },
]

let passed = 0
for (const c of cases) {
  const got = pickExactMangaDex(c.hits, c.query)
  assert.equal(got?.id ?? null, c.want, c.name)
  passed++
  console.log(`  ok  ${c.name}`)
}
console.log(`mangadex match: ${passed}/${cases.length} checks passed`)
