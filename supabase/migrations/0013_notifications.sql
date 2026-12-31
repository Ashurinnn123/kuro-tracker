-- 0013: real chapter-update notifications.
-- Notifications are created client-side after a per-title chapter check
-- (/api/latest-chapter) and persisted here, so read state survives refresh
-- and devices. RLS keeps every row scoped to its owner.

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title_id uuid references public.titles(id) on delete cascade,
  type text not null default 'chapter',
  title text not null,
  body text not null,
  chapter integer,
  link text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.notifications enable row level security;

drop policy if exists "notifications select own" on public.notifications;
create policy "notifications select own"
  on public.notifications for select
  using (auth.uid() = user_id);

drop policy if exists "notifications insert own" on public.notifications;
create policy "notifications insert own"
  on public.notifications for insert
  with check (auth.uid() = user_id);

drop policy if exists "notifications update own" on public.notifications;
create policy "notifications update own"
  on public.notifications for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "notifications delete own" on public.notifications;
create policy "notifications delete own"
  on public.notifications for delete
  using (auth.uid() = user_id);

create index if not exists notifications_user_unread_idx
  on public.notifications (user_id, is_read, created_at desc);

-- Safety net against duplicate chapter notifications for the same title.
create unique index if not exists notifications_title_chapter_uniq
  on public.notifications (title_id, chapter)
  where type = 'chapter' and chapter is not null;

-- Last remote chapter seen by the update checker. The first check stores the
-- current latest WITHOUT notifying (baseline); later increases create a row.
alter table public.titles
  add column if not exists last_checked_chapter integer;
alter table public.titles
  add column if not exists last_checked_at timestamptz;

notify pgrst, 'reload schema';
