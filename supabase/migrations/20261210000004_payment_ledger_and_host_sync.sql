-- Migration 4: Payment verification ledger, idempotent event paystack_reference,
-- and verified host sync RPC (`sync_verified_host_account`).

alter table public.events
  add column if not exists paystack_reference text;

create unique index if not exists events_paystack_reference_unique_idx
  on public.events (paystack_reference)
  where paystack_reference is not null;

create table if not exists public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  kind text not null check (kind in ('event_checkout', 'cash_gift', 'wishlist_cash', 'aso_ebi')),
  status text not null default 'pending' check (status in ('pending', 'verifying', 'verified', 'failed')),
  expected_amount_ngn integer not null check (expected_amount_ngn > 0),
  paid_amount_ngn integer,
  currency text not null default 'NGN',
  host_user_id uuid references auth.users (id) on delete set null,
  customer_email text not null,
  event_slug text,
  payload jsonb not null default '{}'::jsonb,
  paystack_status text,
  paystack_transaction_id text,
  verification_attempts integer not null default 0,
  last_error text,
  fulfilled_entity_id text,
  fulfilled_slug text,
  verified_at timestamptz,
  fulfilled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists payment_transactions_host_status_idx
  on public.payment_transactions (host_user_id, status, created_at desc);

create index if not exists payment_transactions_event_slug_idx
  on public.payment_transactions (event_slug, status);

alter table public.payment_transactions enable row level security;

create policy "payment_tx_host_select"
  on public.payment_transactions for select
  to authenticated
  using (
    (select auth.uid()) = host_user_id
    or coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin'
  );

create policy "payment_tx_host_insert"
  on public.payment_transactions for insert
  to authenticated
  with check (
    (select auth.uid()) = host_user_id
    or (kind in ('cash_gift', 'wishlist_cash', 'aso_ebi') and status = 'pending')
  );

create policy "payment_tx_guest_insert"
  on public.payment_transactions for insert
  to anon
  with check (
    kind in ('cash_gift', 'wishlist_cash', 'aso_ebi')
    and status = 'pending'
    and host_user_id is null
  );

create policy "payment_tx_host_update"
  on public.payment_transactions for update
  to authenticated
  using (
    (select auth.uid()) = host_user_id
    or coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin'
  )
  with check (
    (select auth.uid()) = host_user_id
    or coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin'
  );

create policy "cash_gifts_host_update"
  on public.cash_gifts for update
  to authenticated
  using (
    exists (select 1 from public.events e where e.id = event_id and e.host_id = (select auth.uid()))
    or coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin'
  )
  with check (
    exists (select 1 from public.events e where e.id = event_id and e.host_id = (select auth.uid()))
    or coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin'
  );

create policy "host_signups_self_update"
  on public.host_signups for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update on public.payment_transactions to authenticated;
grant insert on public.payment_transactions to anon;

create or replace function public.sync_verified_host_account(
  p_full_name text default null,
  p_phone text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_name text;
  v_phone text;
  v_provider text;
  v_verified boolean;
  v_require_approval boolean;
begin
  if v_uid is null then
    return;
  end if;

  select
    lower(coalesce(u.email, '')),
    coalesce(
      nullif(trim(p_full_name), ''),
      nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(u.raw_user_meta_data ->> 'name'), ''),
      split_part(coalesce(u.email, 'host'), '@', 1)
    ),
    coalesce(
      nullif(trim(p_phone), ''),
      nullif(trim(u.raw_user_meta_data ->> 'phone'), ''),
      '—'
    ),
    case when coalesce(u.raw_app_meta_data ->> 'provider', '') = 'google' then 'google' else 'email' end,
    (u.email_confirmed_at is not null)
  into v_email, v_name, v_phone, v_provider, v_verified
  from auth.users u
  where u.id = v_uid;

  if v_email is null or v_email = '' then
    return;
  end if;

  select coalesce(require_host_approval, false)
    into v_require_approval
    from public.platform_settings
    where id = 1;

  insert into public.profiles (id, full_name, email, phone, updated_at)
  values (v_uid, v_name, v_email, v_phone, now())
  on conflict (id) do update
    set full_name = excluded.full_name,
        email = excluded.email,
        phone = case when excluded.phone <> '—' then excluded.phone else public.profiles.phone end,
        updated_at = now();

  insert into public.host_signups (
    user_id, full_name, email, phone, city, planned_event_type, plan_tier,
    status, auth_provider, email_verified, notes, updated_at
  )
  values (
    v_uid, v_name, v_email, v_phone, 'Lagos', 'wedding', 'royal',
    case when v_verified and not coalesce(v_require_approval, false) then 'approved' else 'pending' end,
    v_provider, v_verified,
    case
      when v_provider = 'google' then 'Verified via Google Sign-In'
      when v_verified then 'Verified host account via email link'
      else 'Awaiting email verification link'
    end,
    now()
  )
  on conflict (email) do update
    set user_id = excluded.user_id,
        full_name = excluded.full_name,
        phone = case when excluded.phone <> '—' then excluded.phone else public.host_signups.phone end,
        auth_provider = excluded.auth_provider,
        email_verified = (public.host_signups.email_verified or excluded.email_verified),
        status = case
          when public.host_signups.status = 'suspended' then 'suspended'
          when excluded.email_verified and not coalesce(v_require_approval, false) then 'approved'
          else public.host_signups.status
        end,
        updated_at = now();
end;
$$;

revoke execute on function public.sync_verified_host_account(text, text) from public, anon;
grant execute on function public.sync_verified_host_account(text, text) to authenticated;

insert into public.profiles (id, full_name, email, phone)
select
  u.id,
  coalesce(nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''), split_part(u.email, '@', 1)),
  lower(u.email),
  coalesce(nullif(trim(u.raw_user_meta_data ->> 'phone'), ''), '—')
from auth.users u
where u.email is not null
on conflict (id) do nothing;

insert into public.host_signups (
  user_id, full_name, email, phone, city, planned_event_type, plan_tier,
  status, auth_provider, email_verified, notes
)
select
  u.id,
  coalesce(nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''), split_part(u.email, '@', 1)),
  lower(u.email),
  coalesce(nullif(trim(u.raw_user_meta_data ->> 'phone'), ''), '—'),
  'Lagos',
  'wedding',
  'royal',
  case when u.email_confirmed_at is not null then 'approved' else 'pending' end,
  case when coalesce(u.raw_app_meta_data ->> 'provider', '') = 'google' then 'google' else 'email' end,
  (u.email_confirmed_at is not null),
  case when u.email_confirmed_at is not null then 'Verified host account via email link' else 'Awaiting email verification link' end
from auth.users u
where u.email is not null
on conflict (email) do nothing;
