-- 0012: expose public shelves through a safe-column view only.
--
-- Migration 0009 added a permissive SELECT policy on public.titles for every
-- visitor whose owner enabled a public shelf. Because RLS policies are row
-- level (not column level), that also exposed private notes/ratings via direct
-- PostgREST queries with the public anon key. This migration removes that
-- policy and replaces it with a definer view that lists only shelf-safe
-- columns. The owner's own access is unchanged (the 0001 auth.uid() policies).

drop policy if exists "Public shelves are viewable by everyone" on public.titles;

create or replace view public.public_shelf_titles
with (security_invoker = off) as
  select
    p.username,
    t.title,
    t.media_type,
    t.cover_url,
    t.status,
    t.rating,
    t.genres,
    t.total_chapters,
    t.current_chapter,
    t.total_volumes,
    t.current_volume,
    t.updated_at
  from public.titles t
  join public.profiles p on p.id = t.user_id
  where p.is_library_public = true
    and t.status in ('reading', 'completed', 'on_hold');

-- The view is the only public read path for shelf data.
grant select on public.public_shelf_titles to anon, authenticated;

-- Make PostgREST pick up the new view immediately.
notify pgrst, 'reload schema';
