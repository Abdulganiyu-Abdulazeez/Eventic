-- Migration 3: Dynamic Subaccounts for automatic host bank payouts, Demo isolation, Auth verification metadata, and updated 20k/30k/50k default pricing

alter table public.events
  add column if not exists is_demo boolean not null default false,
  add column if not exists paystack_subaccount_code text;

alter table public.host_signups
  add column if not exists auth_provider text not null default 'email' check (auth_provider in ('email', 'google')),
  add column if not exists email_verified boolean not null default false;

update public.platform_settings
set
  paystack_fee_percent = 0,
  celebration_price_ngn = 20000,
  royal_price_ngn = 30000,
  grand_price_ngn = 50000,
  updated_at = now()
where id = 1;
