-- Migration 8 (Strictly Additive / Zero Data Loss):
-- Curated Story Music Library managed by Admins and searchable by Hosts.

create table if not exists public.story_music (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  artist text not null default '',
  category text not null default 'Wedding',
  mood_tags jsonb not null default '[]'::jsonb,
  audio_url text not null,
  duration_label text,
  is_active boolean not null default true,
  created_by_email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists story_music_active_category_idx
  on public.story_music (is_active, category, created_at desc);

alter table public.story_music enable row level security;

create policy "story_music_public_read_active"
  on public.story_music for select
  to anon, authenticated
  using (
    is_active = true
    or coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin'
  );

create policy "story_music_admin_insert"
  on public.story_music for insert
  to authenticated
  with check (coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin');

create policy "story_music_admin_update"
  on public.story_music for update
  to authenticated
  using (coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin')
  with check (coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin');

create policy "story_music_admin_delete"
  on public.story_music for delete
  to authenticated
  using (coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin');

grant select on public.story_music to anon, authenticated;
grant insert, update, delete on public.story_music to authenticated;
