import { NextResponse } from "next/server";
import { canManageEvent, requireHostApi } from "@/lib/auth";
import { getTierEntitlements } from "@/lib/plan-tiers";
import { getEventBySlug, listStoryMusic, updateEvent } from "@/lib/store";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const bundle = await getEventBySlug(slug);
  if (!bundle) {
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  }
  return NextResponse.json({ bundle });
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
    const body = { ...rawBody };

    // Security: non-admin hosts cannot directly mutate planTier, guestCapacity, or ownership via PATCH
    if (auth.session.role !== "admin") {
      delete body.planTier;
      delete body.guestCapacity;
      delete body.paymentStatus;
      delete body.hostId;
      delete body.isDemo;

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

    const updated = await updateEvent(slug, body);
    return NextResponse.json({ bundle: updated });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to update event.";
    const status = msg.toLowerCase().includes("already used") ? 409 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
