-- Migration 14: keep private event fields server-only, and let storage police uploads.
-- Safe to run while the site is live: the server uses the secret key, which is unaffected.

-- 1. Row level security lets anyone read published events, so the private columns have to be
--    withheld by column. bank_details, contacts, paystack_subaccount_code, paystack_reference,
--    discount_code and discount_amount_ngn are left out on purpose. A new column stays private
--    until it is granted here.
revoke select on public.events from anon, authenticated;
grant select (
  id, host_id, slug, hashtag, event_type, title, subtitle, celebrant_names, tagline,
  hero_image_url, venue_image_url, audio_url, event_date, event_end_time, city, venue_name,
  venue_address, map_url, public_transport_directions, dress_code_title, dress_code_note,
  primary_color, secondary_color, color_swatches, prayer_or_quote, rsvp_deadline,
  guest_capacity, enable_welcome_curtain, enable_custom_gifts, enable_cash_gifts,
  enable_outfit_booking, enable_directions, enable_schedule, enable_dress_code, enable_gifts,
  enable_rsvp, enable_wishes, enable_contacts, plan_tier, payment_status, is_published,
  is_demo, design, created_at, updated_at
) on public.events to anon, authenticated;

-- 2. Browsers now send files straight to storage with a single-use pass from the server,
--    so the bucket enforces the size and the types. Keep in step with src/lib/upload-rules.ts.
update storage.buckets
set file_size_limit = 20 * 1024 * 1024,
    allowed_mime_types = array[
      'image/jpeg', 'image/png', 'image/webp', 'image/gif',
      'audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/wav', 'audio/x-wav',
      'audio/ogg', 'audio/aac', 'audio/webm'
    ]
where id = 'event-uploads';
