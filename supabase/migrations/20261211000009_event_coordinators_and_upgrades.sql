-- Migration 9: Multi-coordinator team access (Grand tier) & plan_upgrade payment ledger kind.
-- Strictly additive and non-destructive: zero existing data is modified or dropped.

-- 1. Extend payment_transactions.kind check constraint to include 'plan_upgrade'
alter table public.payment_transactions
  drop constraint if exists payment_transactions_kind_check;

alter table public.payment_transactions
  add constraint payment_transactions_kind_check
  check (kind in ('event_checkout', 'plan_upgrade', 'cash_gift', 'wishlist_cash', 'aso_ebi'));

-- 2. Create event_coordinators table for Grand-tier multi-user dashboard access
create table if not exists public.event_coordinators (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  role text not null default 'coordinator',
  added_by_email text,
  created_at timestamptz not null default now()
);

create unique index if not exists event_coordinators_event_email_unique_idx
  on public.event_coordinators (event_id, lower(email));

create index if not exists event_coordinators_email_idx
  on public.event_coordinators (lower(email));

alter table public.event_coordinators enable row level security;

create policy "event_coordinators_select_owner_or_member"
  on public.event_coordinators for select
  to authenticated
  using (
    lower(email) = lower(coalesce((select auth.jwt()) ->> 'email', ''))
    or exists (
      select 1 from public.events e
      where e.id = event_id and e.host_id = (select auth.uid())
    )
    or coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin'
  );

create policy "event_coordinators_insert_owner_or_admin"
  on public.event_coordinators for insert
  to authenticated
  with check (
    exists (
      select 1 from public.events e
      where e.id = event_id and e.host_id = (select auth.uid())
    )
    or coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin'
  );

create policy "event_coordinators_delete_owner_or_admin"
  on public.event_coordinators for delete
  to authenticated
  using (
    exists (
      select 1 from public.events e
      where e.id = event_id and e.host_id = (select auth.uid())
    )
    or coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin'
  );

grant select, insert, delete on public.event_coordinators to authenticated;
