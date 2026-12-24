# Eventic

**Eventic** is a full-stack multi-tenant event website platform for weddings, birthdays, graduations, anniversaries, and naming ceremonies. Hosts pay once per event (**Basic ₦20,000**, **Popular ₦30,000**, **Grand ₦50,000**) to launch a dedicated guest website (`/<event-hashtag>`) and Host Studio Dashboard, with bookings, gift pledges, matching outfits and prayers in one place. Eventic is event website software, not a bank or wallet: when guests pay for gifts or outfits, Paystack processes the payment and settles it to the host (Eventic takes no cut).

Live deployment: **https://useeventic.vercel.app**

## Routes & Capabilities

- **Landing & Pricing (`/`)**: Editorial showcase, package pricing (**Basic ₦20,000**, **Popular ₦30,000**, **Grand ₦50,000**), and direct triggers to **View Demo Wedding** (`/e/amara-and-tunde-2026`) and **View Demo Birthday** (`/e/zainab-at-30`). Host Dashboard and Admin links are intentionally omitted from the public navbar.
- **Host Authentication (`/login`, `/auth/callback`)**:
  - Sign up creates a **Host** account verified via **email verification link** (or **Google OAuth**) backed by Supabase Auth and synced into `profiles` + `host_signups` via `sync_verified_host_account`.
  - **Forgot Password via 6-Digit OTP**: Sends a password reset OTP to the host's email, verifies it, and updates the password cleanly.
  - **Password Visibility Toggle**: Every password and confirm-password input includes an eye-icon show/hide toggle.
  - Guests on `/<event-hashtag>` (or `/e/[slug]`) never need an account to RSVP, pledge gifts, upload off-list gifts, send cash gifts, or book outfits.
- **Host Studio Dashboard (`/dashboard` & `/dashboard/[slug]`)**:
  - **Primary Event Setup Modal**: Automatically pops up inside `/dashboard` when a newly verified host has no events yet (with `/checkout` seamlessly redirecting into `/dashboard?setup=1`). Hosts pick event type, title, hashtag (live `/<hashtag>` guest link preview), date/venue, two event colours, and package tier, then complete one-time payment to unlock the full dashboard.
  - **Bulletproof Payment Recovery**: Every checkout is recorded in `payment_transactions` before redirect, verified with 3× automatic retries, reconciled via `/api/paystack/callback`, `/api/paystack/verify`, `/api/paystack/webhook`, and `/api/paystack/reconcile` (plus automatic recovery on `/dashboard` load) so network drops never lose paid events.
  - Dynamically themed in each event's own two colours and scoped strictly to the authenticated host's events.
  - Event details are split into When and where, Colours and music, Programme, Contacts and Payments. Hosts can change the date, times and reply deadline. Changing the hashtag moves the link, and old links keep opening the event. The Payments part sets up the Paystack subaccount that settles guest payments to the host.
  - Manage event details, two colours, event type, main picture, audio, welcome note, WhatsApp contacts, Order of Events, RSVPs + door check-in + CSV export, Wishlist items, guest-uploaded Off-List gifts, Cash Gifts, and Aso Ebi packages & orders.
- **Public Event Website (`/[slug]` & `/e/[slug]`)**:
  - **Five templates** (Velvet, Loom, Mihrab, Moonlit Garden, Carnival), chosen in the dashboard's Design tab. Each has its own opening scene, hero, layout and scroll motion. Add `?template=loom` (or `velvet`, `mihrab`, `garden`, `carnival`) to an event URL to preview one. Definitions live in `src/lib/event-design.ts`.
  - **Duas, prayers or blessings wall**: hosts show up to six of their own, guests add theirs without an account and tap Ameen. Hosts can hide or delete any message.
  - **One main picture, always optional**: by default a text flyer drawn from the event's own names, date, colours and template (`src/components/event/Flyer.tsx`). Hosts edit its words and background in the Design tab, or replace it with their own picture.
  - **Floating icons by event type** (`src/components/event/eventIcons.ts`): roses, hearts and rings for weddings, cakes and balloons for birthdays, caps and books for graduations. Grand package only.
  - Shareable clean hashtag URL (`https://useeventic.vercel.app/<event-hashtag>`), with `/e/[slug]` kept compatible for demos and existing links.
  - **Dynamic Two-Colour Theme Engine (`src/lib/theme-engine.ts`)**: Computes WCAG contrast-safe shades from the celebrant's two chosen colours across both the guest site and Host Studio.
  - **Event-Type Cursor Effect (`src/components/event/EventCursorEffect.tsx`)**: Desktop cursor trail tinted in the event's two colours (`wedding` → hearts & rings, `birthday` → confetti ribbons, `graduation` → stars, `anniversary` → twin rings, `naming` → petals).
  - Welcome curtain, live countdown, venue card with Google Maps + local directions, Order of Events accordion, Dress Code swatches, Aso Ebi / outfit booking, Wishlist registry (pledge item or pay cash value), Off-List custom gift photo uploader, Side Cash Gift panel (instant payment or date pledge), Slot RSVP with check-in access code + Google Calendar / `.ics`, Guest Wishes wall, optional background audio player, and grouped WhatsApp contacts.
  - Demo events (`/e/amara-and-tunde-2026` and `/e/zainab-at-30`) are isolated from host dashboards, and their Back control returns guests to the previous URL / platform home.
- **Platform Admin Console (`/admin` & `/admin/login`)**:
  - Hidden from public navigation; strictly gated to `role === "admin"` (`app_metadata.role = 'admin'` in Supabase Auth).
  - Approve, suspend, invite, or remove event host signups; monitor, pause/publish, or delete hosted events; and manage platform brand settings, support contacts, package pricing, approval/maintenance toggles, and default colour pairs.

## Quick Start (Local Mode)

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Without `.env.local`, Eventic runs locally with a JSON store (`.eventic-local-db.json`), local image uploads (`public/uploads/`), and simulated checkout.

## Environment Variables & Live Setup

1. Copy `.env.example` to `.env.local` and configure:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY`
   - `PAYSTACK_SECRET_KEY`
   - `NEXT_PUBLIC_APP_URL` (`http://localhost:3000` locally or `https://useeventic.vercel.app` in production)
   - `SUPABASE_SECRET_KEY` **(required in production)**: server-only service key. Payment fulfilment, webhooks, uploads and guest records depend on it, and migration 10 blocks these writes without it.
   - `SESSION_SECRET` (a long random string): signs local-mode session cookies. It's required if you ever run without Supabase in production.
2. Apply every SQL migration in `supabase/migrations/` in filename order (currently `20261214000001` through `20261224000013`). Migration 13 adds `events.design` and the `event_duas` table; templates, prayers, galleries and guest duas cannot save without it.
   Set `SUPABASE_SECRET_KEY` and redeploy **before** applying `20261214000010_security_hardening.sql`.
3. In **Supabase Dashboard → Authentication**:
   - **URL Configuration**: Set Site URL to `https://useeventic.vercel.app` and allowlist `https://useeventic.vercel.app/auth/callback`, `https://useeventic.vercel.app/**`, and `http://localhost:3000/auth/callback`.
   - **Email Templates → Reset Password**: Include `{{ .Token }}` so users receive their 6-digit password reset OTP.
   - **Providers → Google**: Add your Google Cloud OAuth Client ID & Secret (with Authorized Redirect URI `https://<project-ref>.supabase.co/auth/v1/callback`).
   - Grant your admin account `app_metadata: { "role": "admin" }`.
4. Configure your payment provider dashboard URLs:
   - **Callback URL**: `https://useeventic.vercel.app/api/paystack/callback` (or `http://localhost:3000/api/paystack/callback` locally)
   - **Webhook URL**: `https://useeventic.vercel.app/api/paystack/webhook`
