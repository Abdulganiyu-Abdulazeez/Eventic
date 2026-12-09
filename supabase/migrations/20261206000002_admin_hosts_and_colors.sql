-- Eventic Admin, Host Signups, General Settings & Two-Colour Event Themes
-- Follows Supabase RLS security checklist:
-- - Admin checks use auth.jwt() -> 'app_metadata' (never user_metadata)
-- - RLS enabled on all new public tables with explicit TO roles

alter table public.events
  add column if not exists primary_color text not null default '#AF390A',
  add column if not exists secondary_color text not null default '#C8A044',
  add column if not exists audio_url text;

-- ============================================================
-- HOST SIGNUPS / ACCOUNTS MANAGEMENT
-- ============================================================
create table if not exists public.host_signups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  full_name text not null,
  email text not null unique,
  phone text not null,
  city text not null default 'Lagos',
  planned_event_type text not null default 'wedding' check (planned_event_type in ('wedding', 'birthday', 'graduation', 'anniversary', 'naming', 'other')),
  plan_tier text not null default 'royal' check (plan_tier in ('celebration', 'royal', 'grand')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'suspended')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists host_signups_user_id_idx on public.host_signups (user_id);
create index if not exists host_signups_status_idx on public.host_signups (status);

alter table public.host_signups enable row level security;

create policy "host_signups_public_apply"
  on public.host_signups for insert
  to anon, authenticated
  with check (status = 'pending');

create policy "host_signups_admin_select"
  on public.host_signups for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    or coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin'
  );

create policy "host_signups_admin_update"
  on public.host_signups for update
  to authenticated
  using (coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin')
  with check (coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin');

create policy "host_signups_admin_delete"
  on public.host_signups for delete
  to authenticated
  using (coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin');

-- ============================================================
-- GENERAL PLATFORM SETTINGS (SINGLETON ROW)
-- ============================================================
create table if not exists public.platform_settings (
  id integer primary key default 1 check (id = 1),
  platform_name text not null default 'Eventic',
  support_email text not null default 'hello@eventic.ng',
  support_whatsapp text not null default '+234 800 383 6842',
  paystack_fee_percent numeric(4,2) not null default 2.50,
  celebration_price_ngn integer not null default 25000 check (celebration_price_ngn >= 0),
  royal_price_ngn integer not null default 65000 check (royal_price_ngn >= 0),
  grand_price_ngn integer not null default 150000 check (grand_price_ngn >= 0),
  require_host_approval boolean not null default false,
  allow_public_signups boolean not null default true,
  maintenance_mode boolean not null default false,
  default_primary_color text not null default '#AF390A',
  default_secondary_color text not null default '#C8A044',
  updated_at timestamptz not null default now()
);

alter table public.platform_settings enable row level security;

create policy "platform_settings_public_read"
  on public.platform_settings for select
  to anon, authenticated
  using (true);

create policy "platform_settings_admin_update"
  on public.platform_settings for update
  to authenticated
  using (coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin')
  with check (coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin');

insert into public.platform_settings (id) values (1) on conflict (id) do nothing;

grant select on public.platform_settings to anon, authenticated;
grant insert on public.host_signups to anon, authenticated;
grant all on public.host_signups, public.platform_settings to authenticated;
