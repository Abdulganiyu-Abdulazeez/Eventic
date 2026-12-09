-- Eventic Initial Schema & Row-Level Security Policies
-- Follows Supabase & Postgres best practices:
-- - RLS enabled on every public table
-- - Every FK and RLS filter column indexed
-- - (select auth.uid()) wrapped for query-plan caching
-- - Explicit TO anon / TO authenticated roles (no deprecated auth.role())
-- - Explicit USING + WITH CHECK on UPDATE policies

-- ============================================================
-- 1. PROFILES
-- ============================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  email text not null,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- ============================================================
-- 2. EVENTS
-- ============================================================
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references auth.users (id) on delete cascade,
  slug text not null unique,
  hashtag text not null,
  event_type text not null check (event_type in ('wedding', 'birthday', 'graduation', 'anniversary', 'naming', 'other')),
  title text not null,
  subtitle text not null default '',
  celebrant_names text not null,
  tagline text not null default '',
  hero_image_url text,
  venue_image_url text,
  event_date timestamptz not null,
  event_end_time text,
  city text not null,
  venue_name text not null,
  venue_address text not null,
  map_url text,
  public_transport_directions text,
  dress_code_title text not null default 'Colour Code & Attire',
  dress_code_note text not null default '',
  color_swatches jsonb not null default '[]'::jsonb,
  prayer_or_quote jsonb,
  bank_details jsonb,
  contacts jsonb not null default '[]'::jsonb,
  theme_preset text not null default 'terracotta-gold' check (theme_preset in ('terracotta-gold', 'emerald-ivory', 'midnight-rose', 'royal-plum')),
  rsvp_deadline date,
  guest_capacity integer not null default 300 check (guest_capacity > 0),
  enable_welcome_curtain boolean not null default true,
  enable_custom_gifts boolean not null default true,
  enable_cash_gifts boolean not null default true,
  enable_outfit_booking boolean not null default true,
  plan_tier text not null default 'celebration' check (plan_tier in ('celebration', 'royal', 'grand')),
  payment_status text not null default 'paid' check (payment_status in ('pending', 'paid')),
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists events_host_id_idx on public.events (host_id);
create index if not exists events_published_slug_idx on public.events (slug) where is_published = true;

alter table public.events enable row level security;

create policy "events_public_read_published"
  on public.events for select
  to anon, authenticated
  using (is_published = true or (select auth.uid()) = host_id);

create policy "events_host_insert"
  on public.events for insert
  to authenticated
  with check ((select auth.uid()) = host_id);

create policy "events_host_update"
  on public.events for update
  to authenticated
  using ((select auth.uid()) = host_id)
  with check ((select auth.uid()) = host_id);

create policy "events_host_delete"
  on public.events for delete
  to authenticated
  using ((select auth.uid()) = host_id);

-- ============================================================
-- 3. EVENT SCHEDULE ITEMS (ORDER OF EVENTS)
-- ============================================================
create table if not exists public.event_schedule_items (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  time_label text not null,
  title text not null,
  description text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists event_schedule_items_event_id_idx on public.event_schedule_items (event_id, sort_order);

alter table public.event_schedule_items enable row level security;

create policy "schedule_public_read"
  on public.event_schedule_items for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.events e
      where e.id = event_id and (e.is_published = true or e.host_id = (select auth.uid()))
    )
  );

create policy "schedule_host_manage_insert"
  on public.event_schedule_items for insert
  to authenticated
  with check (
    exists (select 1 from public.events e where e.id = event_id and e.host_id = (select auth.uid()))
  );

create policy "schedule_host_manage_update"
  on public.event_schedule_items for update
  to authenticated
  using (
    exists (select 1 from public.events e where e.id = event_id and e.host_id = (select auth.uid()))
  )
  with check (
    exists (select 1 from public.events e where e.id = event_id and e.host_id = (select auth.uid()))
  );

create policy "schedule_host_manage_delete"
  on public.event_schedule_items for delete
  to authenticated
  using (
    exists (select 1 from public.events e where e.id = event_id and e.host_id = (select auth.uid()))
  );

-- ============================================================
-- 4. GIFT ITEMS (CELEBRANT WISHLIST + GUEST OFF-LIST CUSTOM GIFTS)
-- ============================================================
create table if not exists public.gift_items (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  title text not null,
  description text not null default '',
  category text not null default 'Home & Living',
  estimated_price_ngn integer not null default 0 check (estimated_price_ngn >= 0),
  image_url text not null,
  store_url text,
  quantity_needed integer not null default 1 check (quantity_needed > 0),
  quantity_pledged integer not null default 0 check (quantity_pledged >= 0),
  is_custom_guest_gift boolean not null default false,
  submitted_by_name text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists gift_items_event_id_idx on public.gift_items (event_id);

alter table public.gift_items enable row level security;

create policy "gift_items_public_read"
  on public.gift_items for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.events e
      where e.id = event_id and (e.is_published = true or e.host_id = (select auth.uid()))
    )
  );

create policy "gift_items_host_insert"
  on public.gift_items for insert
  to authenticated
  with check (
    exists (select 1 from public.events e where e.id = event_id and e.host_id = (select auth.uid()))
  );

create policy "gift_items_guest_custom_insert"
  on public.gift_items for insert
  to anon, authenticated
  with check (
    is_custom_guest_gift = true
    and exists (
      select 1 from public.events e
      where e.id = event_id and e.is_published = true and e.enable_custom_gifts = true
    )
  );

create policy "gift_items_host_update"
  on public.gift_items for update
  to authenticated
  using (
    exists (select 1 from public.events e where e.id = event_id and e.host_id = (select auth.uid()))
  )
  with check (
    exists (select 1 from public.events e where e.id = event_id and e.host_id = (select auth.uid()))
  );

create policy "gift_items_host_delete"
  on public.gift_items for delete
  to authenticated
  using (
    exists (select 1 from public.events e where e.id = event_id and e.host_id = (select auth.uid()))
  );

-- ============================================================
-- 5. GIFT PLEDGES (LISTED ITEM, CASH EQUIVALENT, OR CUSTOM ITEM)
-- ============================================================
create table if not exists public.gift_pledges (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  gift_item_id uuid references public.gift_items (id) on delete set null,
  pledge_type text not null check (pledge_type in ('item', 'cash_value', 'custom_item')),
  guest_name text not null,
  guest_email text,
  guest_phone text not null,
  amount_ngn integer not null default 0 check (amount_ngn >= 0),
  promised_date date,
  is_anonymous boolean not null default false,
  custom_item_name text,
  custom_item_image_url text,
  note text,
  payment_status text not null default 'pledged' check (payment_status in ('pledged', 'paid', 'fulfilled')),
  paystack_reference text,
  created_at timestamptz not null default now()
);

create index if not exists gift_pledges_event_id_idx on public.gift_pledges (event_id);
create index if not exists gift_pledges_gift_item_id_idx on public.gift_pledges (gift_item_id);

alter table public.gift_pledges enable row level security;

create policy "gift_pledges_host_read"
  on public.gift_pledges for select
  to authenticated
  using (
    exists (select 1 from public.events e where e.id = event_id and e.host_id = (select auth.uid()))
  );

create policy "gift_pledges_public_insert"
  on public.gift_pledges for insert
  to anon, authenticated
  with check (
    exists (select 1 from public.events e where e.id = event_id and e.is_published = true)
  );

create policy "gift_pledges_host_update"
  on public.gift_pledges for update
  to authenticated
  using (
    exists (select 1 from public.events e where e.id = event_id and e.host_id = (select auth.uid()))
  )
  with check (
    exists (select 1 from public.events e where e.id = event_id and e.host_id = (select auth.uid()))
  );

-- ============================================================
-- 6. CASH GIFTS (INSTANT PAYSTACK OR PLEDGE)
-- ============================================================
create table if not exists public.cash_gifts (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  guest_name text not null,
  guest_email text not null,
  guest_phone text not null,
  amount_ngn integer not null check (amount_ngn > 0),
  gift_mode text not null check (gift_mode in ('instant_pay', 'pledge')),
  promised_date date,
  is_anonymous boolean not null default false,
  message text,
  payment_status text not null default 'pending' check (payment_status in ('pending', 'pledged', 'paid')),
  paystack_reference text unique,
  created_at timestamptz not null default now()
);

create index if not exists cash_gifts_event_id_idx on public.cash_gifts (event_id);

alter table public.cash_gifts enable row level security;

create policy "cash_gifts_host_read"
  on public.cash_gifts for select
  to authenticated
  using (
    exists (select 1 from public.events e where e.id = event_id and e.host_id = (select auth.uid()))
  );

create policy "cash_gifts_public_insert"
  on public.cash_gifts for insert
  to anon, authenticated
  with check (
    exists (
      select 1 from public.events e
      where e.id = event_id and e.is_published = true and e.enable_cash_gifts = true
    )
  );

-- ============================================================
-- 7. OUTFIT / ASO EBI ITEMS & ORDERS
-- ============================================================
create table if not exists public.outfit_items (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  name text not null,
  description text not null default '',
  audience_tag text not null default 'All Guests',
  price_ngn integer not null check (price_ngn >= 0),
  image_url text not null,
  available_sizes jsonb not null default '["5 Yards", "S", "M", "L", "XL"]'::jsonb,
  stock_quantity integer not null default 50 check (stock_quantity >= 0),
  sold_quantity integer not null default 0 check (sold_quantity >= 0),
  order_deadline date,
  created_at timestamptz not null default now()
);

create index if not exists outfit_items_event_id_idx on public.outfit_items (event_id);

alter table public.outfit_items enable row level security;

create policy "outfit_items_public_read"
  on public.outfit_items for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.events e
      where e.id = event_id and (e.is_published = true or e.host_id = (select auth.uid()))
    )
  );

create policy "outfit_items_host_insert"
  on public.outfit_items for insert
  to authenticated
  with check (
    exists (select 1 from public.events e where e.id = event_id and e.host_id = (select auth.uid()))
  );

create policy "outfit_items_host_update"
  on public.outfit_items for update
  to authenticated
  using (
    exists (select 1 from public.events e where e.id = event_id and e.host_id = (select auth.uid()))
  )
  with check (
    exists (select 1 from public.events e where e.id = event_id and e.host_id = (select auth.uid()))
  );

create policy "outfit_items_host_delete"
  on public.outfit_items for delete
  to authenticated
  using (
    exists (select 1 from public.events e where e.id = event_id and e.host_id = (select auth.uid()))
  );

create table if not exists public.outfit_orders (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  outfit_item_id uuid not null references public.outfit_items (id) on delete cascade,
  guest_name text not null,
  guest_email text not null,
  guest_phone text not null,
  size_or_option text not null,
  quantity integer not null default 1 check (quantity > 0),
  total_amount_ngn integer not null check (total_amount_ngn >= 0),
  delivery_note text,
  payment_status text not null default 'pending' check (payment_status in ('pending', 'paid', 'delivered')),
  paystack_reference text unique,
  created_at timestamptz not null default now()
);

create index if not exists outfit_orders_event_id_idx on public.outfit_orders (event_id);
create index if not exists outfit_orders_outfit_item_id_idx on public.outfit_orders (outfit_item_id);

alter table public.outfit_orders enable row level security;

create policy "outfit_orders_host_read"
  on public.outfit_orders for select
  to authenticated
  using (
    exists (select 1 from public.events e where e.id = event_id and e.host_id = (select auth.uid()))
  );

create policy "outfit_orders_public_insert"
  on public.outfit_orders for insert
  to anon, authenticated
  with check (
    exists (
      select 1 from public.events e
      where e.id = event_id and e.is_published = true and e.enable_outfit_booking = true
    )
  );

create policy "outfit_orders_host_update"
  on public.outfit_orders for update
  to authenticated
  using (
    exists (select 1 from public.events e where e.id = event_id and e.host_id = (select auth.uid()))
  )
  with check (
    exists (select 1 from public.events e where e.id = event_id and e.host_id = (select auth.uid()))
  );

-- ============================================================
-- 8. RSVPS (SLOT BOOKING + DIGITAL ACCESS PASS)
-- ============================================================
create table if not exists public.rsvps (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  guest_name text not null,
  guest_email text,
  guest_phone text not null,
  guests_count integer not null default 1 check (guests_count between 1 and 10),
  party_side text not null default 'General Guest',
  dietary_or_note text,
  access_code text not null,
  checked_in boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists rsvps_event_id_idx on public.rsvps (event_id);
create unique index if not exists rsvps_event_access_code_idx on public.rsvps (event_id, access_code);

alter table public.rsvps enable row level security;

create policy "rsvps_host_read"
  on public.rsvps for select
  to authenticated
  using (
    exists (select 1 from public.events e where e.id = event_id and e.host_id = (select auth.uid()))
  );

create policy "rsvps_public_insert"
  on public.rsvps for insert
  to anon, authenticated
  with check (
    exists (select 1 from public.events e where e.id = event_id and e.is_published = true)
  );

create policy "rsvps_host_update"
  on public.rsvps for update
  to authenticated
  using (
    exists (select 1 from public.events e where e.id = event_id and e.host_id = (select auth.uid()))
  )
  with check (
    exists (select 1 from public.events e where e.id = event_id and e.host_id = (select auth.uid()))
  );

-- ============================================================
-- 9. PLATFORM SUBSCRIPTIONS (EVENT PACKAGES PAID VIA PAYSTACK)
-- ============================================================
create table if not exists public.platform_subscriptions (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references auth.users (id) on delete cascade,
  event_id uuid references public.events (id) on delete set null,
  plan_tier text not null check (plan_tier in ('celebration', 'royal', 'grand')),
  amount_ngn integer not null check (amount_ngn > 0),
  paystack_reference text not null unique,
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed')),
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists platform_subscriptions_host_id_idx on public.platform_subscriptions (host_id);
create index if not exists platform_subscriptions_event_id_idx on public.platform_subscriptions (event_id);

alter table public.platform_subscriptions enable row level security;

create policy "subscriptions_host_read"
  on public.platform_subscriptions for select
  to authenticated
  using ((select auth.uid()) = host_id);

-- ============================================================
-- 10. STORAGE BUCKET FOR EVENT, WISHLIST, OUTFIT & CUSTOM GIFT PHOTOS
-- ============================================================
insert into storage.buckets (id, name, public)
values ('event-uploads', 'event-uploads', true)
on conflict (id) do nothing;

create policy "event_uploads_public_read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'event-uploads');

create policy "event_uploads_public_insert"
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'event-uploads');

create policy "event_uploads_authenticated_update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'event-uploads')
  with check (bucket_id = 'event-uploads');

-- Explicit grants for Data API exposure
grant usage on schema public to anon, authenticated;
grant select on public.events, public.event_schedule_items, public.gift_items, public.outfit_items to anon, authenticated;
grant insert on public.gift_items, public.gift_pledges, public.cash_gifts, public.outfit_orders, public.rsvps to anon, authenticated;
grant all on public.profiles, public.events, public.event_schedule_items, public.gift_items, public.gift_pledges, public.cash_gifts, public.outfit_items, public.outfit_orders, public.rsvps, public.platform_subscriptions to authenticated;
