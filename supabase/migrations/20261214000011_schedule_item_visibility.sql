-- Migration 11: per-item visibility for the Order of Events.
-- Hosts can hide individual programme items from guests without deleting them.
-- Strictly additive: existing items default to visible.

alter table public.event_schedule_items
  add column if not exists is_hidden boolean not null default false;
