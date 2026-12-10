-- Migration 6: Admin Accounts table, protected default Super Admin,
-- and secure admin management RPCs (add/promote, revoke/reactivate, remove).

create table if not exists public.admin_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete set null,
  email text not null unique,
  full_name text not null,
  role_level text not null default 'admin' check (role_level in ('super_admin', 'admin')),
  is_default boolean not null default false,
  status text not null default 'active' check (status in ('active', 'revoked')),
  added_by_email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists admin_accounts_email_lower_idx
  on public.admin_accounts (lower(email));

create index if not exists admin_accounts_user_id_idx
  on public.admin_accounts (user_id);

alter table public.admin_accounts enable row level security;

create policy "admin_accounts_admin_all"
  on public.admin_accounts for all
  to authenticated
  using (coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin')
  with check (coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin');

grant select, insert, update, delete on public.admin_accounts to authenticated;

-- Seed the protected default Super Admin in admin_accounts (abdulganiyuabdulazeez20@gmail.com)
insert into public.admin_accounts (
  email,
  full_name,
  role_level,
  is_default,
  status,
  added_by_email
)
values (
  'abdulganiyuabdulazeez20@gmail.com',
  'Abdulganiyu Abdulazeez',
  'super_admin',
  true,
  'active',
  'system'
)
on conflict (email) do update
  set role_level = 'super_admin',
      is_default = true,
      status = 'active',
      updated_at = now();

-- Helper: verify caller is an active admin
create or replace function public.is_caller_active_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select
    auth.uid() is not null
    and (
      coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin'
      or exists (
        select 1 from public.admin_accounts a
        where a.status = 'active'
          and (a.user_id = auth.uid() or lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', '')))
      )
    );
$$;

revoke execute on function public.is_caller_active_admin() from public, anon;
grant execute on function public.is_caller_active_admin() to authenticated;

-- Admin-only RPC: Add a new admin (creating auth.users if needed) or promote existing user
create or replace function public.admin_add_or_promote_admin(
  p_email text,
  p_full_name text,
  p_password text default null,
  p_role_level text default 'admin'
)
returns setof public.admin_accounts
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_name text := trim(coalesce(p_full_name, ''));
  v_role text := case when p_role_level = 'super_admin' then 'super_admin' else 'admin' end;
  v_caller_email text := lower(coalesce(auth.jwt() ->> 'email', 'admin'));
  v_user_id uuid;
  v_admin_row public.admin_accounts%rowtype;
begin
  if not public.is_caller_active_admin() then
    raise exception 'Admin access required.';
  end if;

  if v_email = '' or position('@' in v_email) = 0 then
    raise exception 'Enter a valid email address.';
  end if;

  if v_name = '' then
    v_name := split_part(v_email, '@', 1);
  end if;

  select id into v_user_id
  from auth.users
  where lower(email) = v_email
  limit 1;

  if v_user_id is not null then
    -- Existing user: promote to admin (and optionally update password if supplied)
    update auth.users
    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb,
        raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('full_name', v_name),
        encrypted_password = case
          when p_password is not null and length(p_password) >= 6
          then extensions.crypt(p_password, extensions.gen_salt('bf'))
          else encrypted_password
        end,
        email_confirmed_at = coalesce(email_confirmed_at, now()),
        updated_at = now()
    where id = v_user_id;
  elsif p_password is not null and length(p_password) >= 6 then
    -- Brand-new admin account with initial password: create in auth.users + auth.identities
    v_user_id := gen_random_uuid();

    insert into auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      confirmation_token,
      recovery_token,
      email_change_token_new,
      email_change,
      raw_app_meta_data,
      raw_user_meta_data,
      is_super_admin,
      created_at,
      updated_at
    )
    values (
      '00000000-0000-0000-0000-000000000000',
      v_user_id,
      'authenticated',
      'authenticated',
      v_email,
      extensions.crypt(p_password, extensions.gen_salt('bf')),
      now(),
      '',
      '',
      '',
      '',
      jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email'), 'role', 'admin'),
      jsonb_build_object('sub', v_user_id::text, 'email', v_email, 'full_name', v_name, 'email_verified', true, 'phone_verified', false),
      false,
      now(),
      now()
    );

    insert into auth.identities (
      id,
      user_id,
      provider_id,
      provider,
      identity_data,
      last_sign_in_at,
      created_at,
      updated_at
    )
    values (
      gen_random_uuid(),
      v_user_id,
      v_user_id::text,
      'email',
      jsonb_build_object('sub', v_user_id::text, 'email', v_email, 'email_verified', true, 'phone_verified', false),
      now(),
      now(),
      now()
    );
  end if;

  insert into public.admin_accounts (
    user_id,
    email,
    full_name,
    role_level,
    status,
    added_by_email,
    updated_at
  )
  values (
    v_user_id,
    v_email,
    v_name,
    v_role,
    'active',
    v_caller_email,
    now()
  )
  on conflict (email) do update
    set user_id = coalesce(excluded.user_id, public.admin_accounts.user_id),
        full_name = excluded.full_name,
        role_level = case
          when public.admin_accounts.is_default then 'super_admin'
          else excluded.role_level
        end,
        status = 'active',
        updated_at = now()
  returning * into v_admin_row;

  return next v_admin_row;
end;
$$;

revoke execute on function public.admin_add_or_promote_admin(text, text, text, text) from public, anon;
grant execute on function public.admin_add_or_promote_admin(text, text, text, text) to authenticated;

-- Admin-only RPC: Revoke or reactivate an admin (protects default super admin)
create or replace function public.admin_set_admin_status(
  p_admin_id uuid,
  p_status text
)
returns setof public.admin_accounts
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.admin_accounts%rowtype;
begin
  if not public.is_caller_active_admin() then
    raise exception 'Admin access required.';
  end if;

  if p_status not in ('active', 'revoked') then
    raise exception 'Invalid status.';
  end if;

  select * into v_row from public.admin_accounts where id = p_admin_id;
  if not found then
    raise exception 'Admin account not found.';
  end if;

  if v_row.is_default and p_status = 'revoked' then
    raise exception 'The default super admin cannot be revoked.';
  end if;

  update public.admin_accounts
  set status = p_status,
      updated_at = now()
  where id = p_admin_id
  returning * into v_row;

  if p_status = 'revoked' then
    update auth.users
    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) - 'role',
        updated_at = now()
    where id = v_row.user_id or lower(email) = lower(v_row.email);
  else
    update auth.users
    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb,
        updated_at = now()
    where id = v_row.user_id or lower(email) = lower(v_row.email);
  end if;

  return next v_row;
end;
$$;

revoke execute on function public.admin_set_admin_status(uuid, text) from public, anon;
grant execute on function public.admin_set_admin_status(uuid, text) to authenticated;

-- Admin-only RPC: Remove an admin (protects default super admin)
create or replace function public.admin_remove_admin(p_admin_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.admin_accounts%rowtype;
begin
  if not public.is_caller_active_admin() then
    raise exception 'Admin access required.';
  end if;

  select * into v_row from public.admin_accounts where id = p_admin_id;
  if not found then
    return false;
  end if;

  if v_row.is_default then
    raise exception 'The default super admin cannot be deleted.';
  end if;

  update auth.users
  set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) - 'role',
      updated_at = now()
  where id = v_row.user_id or lower(email) = lower(v_row.email);

  delete from public.admin_accounts where id = p_admin_id;
  return true;
end;
$$;

revoke execute on function public.admin_remove_admin(uuid) from public, anon;
grant execute on function public.admin_remove_admin(uuid) to authenticated;

-- Keep sync_verified_host_account aware of pre-authorized active admin_accounts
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
  v_is_admin boolean;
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

  -- If this email is pre-authorized in admin_accounts, sync user_id and admin role
  select exists (
    select 1 from public.admin_accounts a
    where lower(a.email) = v_email and a.status = 'active'
  ) into v_is_admin;

  if v_is_admin then
    update public.admin_accounts
    set user_id = v_uid, updated_at = now()
    where lower(email) = v_email;

    update auth.users
    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb,
        updated_at = now()
    where id = v_uid;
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
