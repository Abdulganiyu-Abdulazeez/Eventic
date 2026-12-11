-- Migration 7 (Strictly Additive / Zero Data Loss):
-- Per-section visibility toggles so hosts can independently enable or disable
-- Event Directions, Order of Events, Dress Code, Wishlist, Slot RSVP, Guest Wishes, and Contacts.

alter table public.events
  add column if not exists enable_directions boolean not null default true,
  add column if not exists enable_schedule boolean not null default true,
  add column if not exists enable_dress_code boolean not null default true,
  add column if not exists enable_gifts boolean not null default true,
  add column if not exists enable_rsvp boolean not null default true,
  add column if not exists enable_wishes boolean not null default true,
  add column if not exists enable_contacts boolean not null default true;
