-- Migration 15: how many times guests have said each dua or prayer on an event page.
-- Strictly additive. The app works without it: guests still count for themselves, and only the
-- shared total stays at zero.

create table if not exists public.event_recitations (
  event_id uuid not null references public.events(id) on delete cascade,
  prayer_id text not null check (char_length(prayer_id) between 1 and 40),
  total bigint not null default 0 check (total >= 0),
  updated_at timestamptz not null default now(),
  primary key (event_id, prayer_id)
);

-- Same rule as event_duas: everything goes through the server with the service key.
alter table public.event_recitations enable row level security;
revoke all on public.event_recitations from anon, authenticated;
grant all on public.event_recitations to service_role;

-- Adds in one step, so two guests tapping at the same moment are both counted.
create or replace function public.add_recitations(p_event uuid, p_prayer text, p_times integer)
returns bigint
language sql
security invoker
set search_path = ''
as $$
  insert into public.event_recitations as r (event_id, prayer_id, total)
  values (p_event, p_prayer, least(greatest(p_times, 1), 100))
  on conflict (event_id, prayer_id)
  do update set total = r.total + excluded.total, updated_at = now()
  returning r.total;
$$;
revoke all on function public.add_recitations(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.add_recitations(uuid, text, integer) to service_role;
