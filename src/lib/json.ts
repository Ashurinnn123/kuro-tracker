// Shared types for untrusted upstream JSON (AniList/Kitsu/Jikan/MangaDex and
// Supabase payloads). These boundaries are read defensively with optional
// chaining, so a permissive record type is intentional. Keeping the single
// `any` here avoids scattering it across every mapper.
/* eslint-disable @typescript-eslint/no-explicit-any */
export type Loose = Record<string, any>
