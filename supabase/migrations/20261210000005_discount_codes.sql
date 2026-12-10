-- Migration 5: Database-backed Discount Codes (percentage or fixed NGN, all or specific plans,
-- optional usage cap & expiry, 100% free checkout audit support, strict RLS).

create table if not exists public.discount_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  description text not null default '',
  discount_type text not null check (discount_type in ('percentage', 'fixed')),
  discount_value integer not null check (discount_value > 0),
  applicable_plans jsonb not null default '["all"]'::jsonb,
  max_uses integer check (max_uses is null or max_uses > 0),
  times_used integer not null default 0 check (times_used >= 0),
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint discount_codes_percentage_max_100 check (
    discount_type <> 'percentage' or discount_value <= 100
  )
);

create index if not exists discount_codes_code_upper_idx
  on public.discount_codes (upper(code));

alter table public.discount_codes enable row level security;

create policy "discount_codes_admin_all"
  on public.discount_codes for all
  to authenticated
  using (coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin')
  with check (coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin');

grant select, insert, update, delete on public.discount_codes to authenticated;

-- Allow ₦0 audit entries in payment_transactions for 100%-discounted free launches
alter table public.payment_transactions
  drop constraint if exists payment_transactions_expected_amount_ngn_check;

alter table public.payment_transactions
  add constraint payment_transactions_expected_amount_ngn_check
  check (expected_amount_ngn >= 0);

alter table public.payment_transactions
  add column if not exists discount_code text,
  add column if not exists discount_amount_ngn integer not null default 0;

alter table public.events
  add column if not exists discount_code text,
  add column if not exists discount_amount_ngn integer not null default 0;

-- Secure single-code lookup RPC for authenticated hosts (prevents scraping all promo codes)
create or replace function public.lookup_discount_code(p_code text)
returns setof public.discount_codes
language sql
security definer
set search_path = public
as $$
  select *
  from public.discount_codes
  where upper(code) = upper(trim(coalesce(p_code, '')))
  limit 1;
$$;

revoke execute on function public.lookup_discount_code(text) from public, anon;
grant execute on function public.lookup_discount_code(text) to authenticated;

-- Atomic usage increment RPC (enforces max_uses & active/expiry under concurrency)
create or replace function public.increment_discount_code_usage(p_code text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated integer;
begin
  if auth.uid() is null then
    return false;
  end if;

  update public.discount_codes
  set times_used = times_used + 1,
      updated_at = now()
  where upper(code) = upper(trim(coalesce(p_code, '')))
    and is_active = true
    and (expires_at is null or expires_at > now())
    and (max_uses is null or times_used < max_uses);

  get diagnostics v_updated = row_count;
  return v_updated > 0;
end;
$$;

revoke execute on function public.increment_discount_code_usage(text) from public, anon;
grant execute on function public.increment_discount_code_usage(text) to authenticated;
