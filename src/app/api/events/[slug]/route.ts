import { NextResponse } from "next/server";
import { canManageEvent, getCurrentSession, isEventOwner, requireHostApi } from "@/lib/auth";
import { getTierEntitlements } from "@/lib/plan-tiers";
import {
  getEventBySlug,
  getPlatformSettings,
  listHostAccounts,
  listStoryMusic,
  updateEvent,
} from "@/lib/store";
import { toPublicEventBundle } from "@/lib/security";

const HOST_EDITABLE_FIELDS = [
  "title",
  "subtitle",
  "celebrantNames",
  "eventType",
  "hashtag",
  "slug",
  "tagline",
  "heroImageUrl",
  "venueImageUrl",
  "audioUrl",
  "eventDate",
  "eventEndTime",
  "city",
  "venueName",
  "venueAddress",
  "mapUrl",
  "publicTransportDirections",
  "dressCodeTitle",
  "dressCodeNote",
  "primaryColor",
  "secondaryColor",
  "colorSwatches",
  "prayerOrQuote",
  "bankDetails",
  "contacts",
  "rsvpDeadline",
  "enableWelcomeCurtain",
  "enableDirections",
  "enableSchedule",
  "enableDressCode",
  "enableGifts",
  "enableCustomGifts",
  "enableCashGifts",
  "enableOutfitBooking",
  "enableRsvp",
  "enableWishes",
  "enableContacts",
  "isPublished",
  "schedule",
] as const;

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const bundle = await getEventBySlug(slug);
  if (!bundle) {
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  }
  const session = await getCurrentSession();
  if (canManageEvent(session, bundle.event)) {
    return NextResponse.json({ bundle });
  }
  if (!bundle.event.isPublished) {
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  }
  return NextResponse.json({ bundle: toPublicEventBundle(bundle) });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const auth = await requireHostApi();
  if (!auth.allowed || !auth.session) {
    return NextResponse.json(
      { error: auth.reason || "Authentication required." },
      { status: 401 }
    );
  }

  try {
    const { slug } = await context.params;
    const existing = await getEventBySlug(slug);
    if (!existing) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }
    if (!canManageEvent(auth.session, existing.event)) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    const rawBody = (await request.json()) as Record<string, unknown>;
    const isAdmin = auth.session.role === "admin";
    const isOwner = isEventOwner(auth.session, existing.event);

    // Security: non-admins may only change an explicit allowlist of content fields.
    // Plan tier, capacity, payment status, ownership, payment references and
    // payout subaccounts can never be set through this endpoint.
    const body: Record<string, unknown> = isAdmin ? { ...rawBody } : {};
    if (!isAdmin) {
      for (const key of HOST_EDITABLE_FIELDS) {
        if (key in rawBody) body[key] = rawBody[key];
      }

      // Payout details are owner-only, and the verified subaccount is preserved:
      // it can only be changed through /api/paystack/subaccount (which resolves the bank account).
      if ("bankDetails" in body) {
        if (!isOwner) {
          return NextResponse.json(
            { error: "Only the main event owner can change payout bank details." },
            { status: 403 }
          );
        }
        const incoming = (body.bankDetails || {}) as Record<string, unknown>;
        body.bankDetails = {
          bankName: String(incoming.bankName || ""),
          bankCode: incoming.bankCode ? String(incoming.bankCode) : undefined,
          accountName: String(incoming.accountName || ""),
          accountNumber: String(incoming.accountNumber || ""),
          subaccountCode: existing.event.bankDetails?.subaccountCode,
          autoPayoutEnabled: existing.event.bankDetails?.autoPayoutEnabled,
        };
      }

      // Publishing respects admin approval when the platform requires it
      if (body.isPublished === true && !existing.event.isPublished) {
        const settings = await getPlatformSettings();
        if (settings.requireHostApproval) {
          const hosts = await listHostAccounts();
          const email = auth.session.email.trim().toLowerCase();
          const approved = hosts.some(
            (h) => h.email.trim().toLowerCase() === email && h.status === "approved"
          );
          if (!approved) {
            return NextResponse.json(
              { error: "Your host account is awaiting admin approval before this site can go live." },
              { status: 403 }
            );
          }
        }
      }

      const entitlements = getTierEntitlements(existing.event.planTier);

      if (!entitlements.canUseWelcomeCurtain && body.enableWelcomeCurtain === true) {
        return NextResponse.json(
          {
            error:
              "Welcome Curtain is locked on Basic. Upgrade to Popular or Grand to unlock it.",
            upgradeRequired: "royal",
          },
          { status: 403 }
        );
      }

      if (!entitlements.canUseAsoEbi && body.enableOutfitBooking === true) {
        return NextResponse.json(
          {
            error:
              "Aso Ebi & Outfit Booking is locked on Basic. Upgrade to Popular or Grand to unlock it.",
            upgradeRequired: "royal",
          },
          { status: 403 }
        );
      }

      if (
        !entitlements.canUploadCustomMusic &&
        typeof body.audioUrl === "string" &&
        body.audioUrl.trim() !== ""
      ) {
        const nextUrl = body.audioUrl.trim();
        const library = await listStoryMusic({ includeInactive: false });
        const allowedLimit = entitlements.maxLibrarySongs ?? 2;
        const allowedUrls = new Set(
          library.slice(0, allowedLimit).map((t) => t.audioUrl.trim())
        );
        if (!allowedUrls.has(nextUrl)) {
          return NextResponse.json(
            {
              error:
                "Basic includes 2 starter Story Music tracks only — custom uploads and the full library require Popular or Grand.",
              upgradeRequired: "royal",
            },
            { status: 403 }
          );
        }
      }
    }

    const updated = await updateEvent(slug, body as Parameters<typeof updateEvent>[1]);
    return NextResponse.json({ bundle: updated });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to update event.";
    const status = msg.toLowerCase().includes("already used") ? 409 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
