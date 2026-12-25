import type { FullEventBundle } from "@/lib/types";

/**
 * True when the app runs against Supabase Auth (production / staging).
 * Legacy local JSON auth routes must be disabled in that mode.
 */
export function isSupabaseAuthMode(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  );
}

/**
 * Accepts only same-origin relative paths. Rejects protocol-relative
 * ("//evil.com"), backslash tricks ("/\\evil.com") and absolute URLs.
 */
export function safeRelativePath(
  input: string | null | undefined,
  fallback: string
): string {
  if (typeof input !== "string") return fallback;
  const value = input.trim();
  if (!value.startsWith("/")) return fallback;
  if (value.startsWith("//") || value.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f]/.test(value)) return fallback;
  return value;
}

/**
 * Slugs and hashtags are restricted to letters, digits and hyphens. Anything else
 * (%, _, commas, dots, parentheses) is rejected so it can never reach a
 * PostgREST filter string or act as an ILIKE wildcard.
 */
export function isSafeSlug(value: string): boolean {
  return /^[A-Za-z0-9-]{1,64}$/.test(value);
}

/**
 * Strips guest PII, payment references, access codes and internal fields
 * before an event bundle is sent to anyone who cannot manage the event.
 */
export function toPublicEventBundle(bundle: FullEventBundle): FullEventBundle {
  const { event } = bundle;
  return {
    event: {
      ...event,
      hostId: "",
      coordinatorEmails: undefined,
      paystackReference: undefined,
      discountCode: undefined,
      discountAmountNgn: undefined,
      bankDetails: event.bankDetails
        ? {
            bankName: event.bankDetails.bankName,
            accountName: event.bankDetails.accountName,
            accountNumber: event.bankDetails.accountNumber,
          }
        : undefined,
    },
    schedule: bundle.schedule.filter((s) => !s.isHidden),
    gifts: bundle.gifts,
    outfits: bundle.outfits,
    // Only seat counts are needed publicly (capacity display)
    rsvps: bundle.rsvps.map((r) => ({
      id: r.id,
      eventId: r.eventId,
      guestName: "",
      guestPhone: "",
      guestsCount: r.guestsCount,
      partySide: "",
      accessCode: "",
      checkedIn: false,
      createdAt: r.createdAt,
    })),
    // Only the public wishes wall (name or anonymous + message) is exposed
    cashGifts: bundle.cashGifts
      .filter((c) => c.message && c.message.trim().length > 0)
      .map((c) => ({
        id: c.id,
        eventId: c.eventId,
        guestName: c.isAnonymous ? "" : c.guestName,
        guestEmail: "",
        guestPhone: "",
        amountNgn: 0,
        giftMode: c.giftMode,
        isAnonymous: c.isAnonymous,
        message: c.message,
        paymentStatus: c.paymentStatus,
        createdAt: c.createdAt,
      })),
    duas: (bundle.duas ?? [])
      .filter((d) => !d.isHidden)
      .map((d) => ({ ...d, guestName: d.isAnonymous ? "" : d.guestName })),
    recitations: bundle.recitations,
    pledges: [],
    outfitOrders: [],
    coordinators: undefined,
  };
}

/**
 * Public origin used to build redirect and payment-callback URLs. In production the
 * configured NEXT_PUBLIC_APP_URL wins; client-supplied X-Forwarded-Host is never trusted.
 */
export function getPublicOrigin(request: Request): string {
  const envUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (envUrl && process.env.NODE_ENV === "production" && !envUrl.includes("localhost")) {
    return envUrl.replace(/\/+$/, "");
  }
  return new URL(request.url).origin;
}
