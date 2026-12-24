-- Migration 13: event design (template, host prayers, text flyer) and the guest duas wall.
-- Strictly additive. Apply BEFORE deploying the matching app version: saving a design or
-- leaving a dua needs these. Until then, existing events keep working with default designs.

alter table public.events
  add column if not exists design jsonb;

create table if not exists public.event_duas (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  guest_name text not null check (char_length(guest_name) between 1 and 80),
  message text not null check (char_length(message) between 1 and 400),
  is_anonymous boolean not null default false,
  is_hidden boolean not null default false,
  ameen_count integer not null default 0 check (ameen_count >= 0),
  created_at timestamptz not null default now()
);

create index if not exists event_duas_event_created_idx
  on public.event_duas (event_id, created_at desc);

-- All access goes through the server with the service key, which strips the names of
-- anonymous guests. No anon or authenticated policies are created on purpose.
alter table public.event_duas enable row level security;
revoke all on public.event_duas from anon, authenticated;
grant all on public.event_duas to service_role;
