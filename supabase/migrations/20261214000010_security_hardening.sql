-- Migration 10: Security hardening (billing integrity, payment ledger, guest records, storage).
--
-- PREREQUISITE: set SUPABASE_SECRET_KEY (service role) in the app's environment and
-- redeploy BEFORE applying this migration. After this migration, event creation,
-- payment-ledger updates, "paid" guest records and storage uploads are performed
-- only by the server with the service key (or by platform admins).
--
-- Strictly additive for data: no rows are modified or dropped.

-- ============================================================
-- Helper: is the current request privileged (service role, DB owner or platform admin)?
-- ============================================================
create or replace function public.eventic_is_privileged()
returns boolean
language sql
stable
set search_path = public
as $$
  select
    coalesce((select auth.jwt()) ->> 'role', '') = 'service_role'
    -- session_user, not current_user: inside SECURITY DEFINER triggers current_user is
    -- the function owner (postgres), which would make every request look privileged.
    -- API requests log in as "authenticator"; only direct DB sessions match these.
    or session_user in ('postgres', 'supabase_admin')
    or coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin';
$$;

revoke execute on function public.eventic_is_privileged() from public;
grant execute on function public.eventic_is_privileged() to anon, authenticated, service_role;

-- ============================================================
-- 1. Events: hosts can never create paid events or change billing fields directly
-- ============================================================
create or replace function public.eventic_guard_event_billing()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_requires_approval boolean;
  v_host_approved boolean;
begin
  if public.eventic_is_privileged() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    raise exception 'Events can only be created through verified checkout.'
      using errcode = '42501';
  end if;

  if new.host_id is distinct from old.host_id
     or new.plan_tier is distinct from old.plan_tier
     or new.guest_capacity is distinct from old.guest_capacity
     or new.payment_status is distinct from old.payment_status
     or new.paystack_reference is distinct from old.paystack_reference
     or new.discount_code is distinct from old.discount_code
     or new.discount_amount_ngn is distinct from old.discount_amount_ngn
     or new.paystack_subaccount_code is distinct from old.paystack_subaccount_code
     or (new.bank_details ->> 'subaccountCode') is distinct from (old.bank_details ->> 'subaccountCode')
  then
    raise exception 'Plan, payment and payout fields can only be changed by the platform.'
      using errcode = '42501';
  end if;

  -- Publishing respects admin approval when the platform requires it
  if new.is_published = true and coalesce(old.is_published, false) = false then
    select coalesce(require_host_approval, false)
      into v_requires_approval
      from public.platform_settings
     where id = 1;

    if coalesce(v_requires_approval, false) then
      select exists (
        select 1 from public.host_signups hs
        where hs.user_id = (select auth.uid()) and hs.status = 'approved'
      ) into v_host_approved;

      if not v_host_approved then
        raise exception 'Host account is awaiting admin approval before publishing.'
          using errcode = '42501';
      end if;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists eventic_guard_event_billing on public.events;
create trigger eventic_guard_event_billing
  before insert or update on public.events
  for each row execute function public.eventic_guard_event_billing();

-- ============================================================
-- 2. Payment ledger: hosts may read and open pending intents, never verify them
-- ============================================================
drop policy if exists "payment_tx_host_update" on public.payment_transactions;
drop policy if exists "payment_tx_admin_update" on public.payment_transactions;
create policy "payment_tx_admin_update"
  on public.payment_transactions for update
  to authenticated
  using (coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin')
  with check (coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin');

drop policy if exists "payment_tx_host_insert" on public.payment_transactions;
create policy "payment_tx_host_insert"
  on public.payment_transactions for insert
  to authenticated
  with check (
    status = 'pending'
    and verified_at is null
    and fulfilled_at is null
    and paid_amount_ngn is null
    and (
      (select auth.uid()) = host_user_id
      or (kind in ('cash_gift', 'wishlist_cash', 'aso_ebi') and host_user_id is null)
    )
  );

-- ============================================================
-- 3. Guest records: the public can pledge, but only the server can record "paid"
-- ============================================================
create or replace function public.eventic_guard_guest_paid_insert()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if public.eventic_is_privileged() then
    return new;
  end if;
  if new.payment_status = 'paid' or new.paystack_reference is not null then
    raise exception 'Paid records can only be created after server-side payment verification.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists eventic_guard_cash_gift_paid on public.cash_gifts;
create trigger eventic_guard_cash_gift_paid
  before insert on public.cash_gifts
  for each row execute function public.eventic_guard_guest_paid_insert();

drop trigger if exists eventic_guard_pledge_paid on public.gift_pledges;
create trigger eventic_guard_pledge_paid
  before insert on public.gift_pledges
  for each row execute function public.eventic_guard_guest_paid_insert();

drop trigger if exists eventic_guard_outfit_order_paid on public.outfit_orders;
create trigger eventic_guard_outfit_order_paid
  before insert on public.outfit_orders
  for each row execute function public.eventic_guard_guest_paid_insert();

-- ============================================================
-- 4. Storage: uploads go through /api/uploads (service key, random names, no overwrite)
-- ============================================================
drop policy if exists "event_uploads_authenticated_update" on storage.objects;
drop policy if exists "event_uploads_public_insert" on storage.objects;
