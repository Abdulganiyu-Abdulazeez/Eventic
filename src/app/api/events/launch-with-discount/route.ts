import { parseTradition } from "@/lib/event-design";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireHostApi } from "@/lib/auth";
import { evaluateDiscountForPlan, normalizeDiscountCode } from "@/lib/discounts";
import {
  createEvent,
  createPaymentTransaction,
  findDiscountCodeByCode,
  getPlatformSettings,
  redeemDiscountCodeUsage,
  updatePaymentTransaction,
} from "@/lib/store";
import { getPricingPlans, type EventType, type PlanTier } from "@/lib/types";

/**
 * Launches an event immediately WITHOUT calling Paystack when a valid discount code
 * reduces the plan price by 100% (finalAmountNgn === 0).
 */
export async function POST(request: Request) {
  const auth = await requireHostApi();
  if (!auth.allowed || !auth.session) {
    return NextResponse.json(
      { error: auth.reason || "Sign in to launch your event." },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const rawCode = String(body.discountCode || "");
    const cleanCode = normalizeDiscountCode(rawCode);
    const planTier = (body.planTier || "royal") as PlanTier;

    if (!cleanCode) {
      return NextResponse.json(
        { error: "A valid 100% discount code is required for free launch." },
        { status: 400 }
      );
    }

    if (
      !body.title ||
      !body.celebrantNames ||
      !body.eventDate ||
      !body.venueName ||
      !body.city
    ) {
      return NextResponse.json(
        { error: "Fill in event title, celebrant names, date, city, and venue." },
        { status: 400 }
      );
    }

    const settings = await getPlatformSettings();
    if (settings.maintenanceMode) {
      return NextResponse.json(
        { error: "New event creation is temporarily paused for maintenance." },
        { status: 503 }
      );
    }

    const plans = getPricingPlans(settings);
    const plan = plans.find((p) => p.id === planTier) ?? plans[1];

    // Strictly re-validate discount on the server
    const discountRecord = await findDiscountCodeByCode(cleanCode);
    const evalResult = evaluateDiscountForPlan(
      discountRecord,
      plan.id,
      plan.priceNgn
    );

    if (!evalResult.valid) {
      return NextResponse.json(
        { error: evalResult.reason || "Invalid discount code." },
        { status: 400 }
      );
    }

    if (!evalResult.isFree || evalResult.finalAmountNgn > 0) {
      return NextResponse.json(
        {
          error: `This discount reduces the price to ₦${evalResult.finalAmountNgn.toLocaleString()}, so online payment is still required.`,
        },
        { status: 400 }
      );
    }

    // Atomically increment redemption count (protects against max_uses race conditions)
    const redeemed = await redeemDiscountCodeUsage(cleanCode);
    if (!redeemed) {
      return NextResponse.json(
        { error: "This discount code is no longer available or has reached its limit." },
        { status: 409 }
      );
    }

    const reference = `DISC_${cleanCode}_${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

    await createPaymentTransaction({
      reference,
      kind: "event_checkout",
      expectedAmountNgn: 0,
      hostUserId: auth.session.userId,
      customerEmail: auth.session.email,
      discountCode: cleanCode,
      discountAmountNgn: evalResult.discountAmountNgn,
      payload: {
        title: body.title,
        celebrantNames: body.celebrantNames,
        eventType: body.eventType || "wedding",
        hashtag: body.hashtag,
        planTier: plan.id,
        discountCode: cleanCode,
        weddingMusicStyle: body.weddingMusicStyle,
        tradition: parseTradition(body.tradition),
      },
    }).catch(() => {});

    const bundle = await createEvent({
      title: String(body.title),
      subtitle: body.subtitle ? String(body.subtitle) : undefined,
      celebrantNames: String(body.celebrantNames),
      eventType: (body.eventType as EventType) || "wedding",
      slug: body.slug ? String(body.slug) : undefined,
      hashtag: body.hashtag ? String(body.hashtag) : undefined,
      eventDate: String(body.eventDate),
      eventEndTime: body.eventEndTime ? String(body.eventEndTime) : undefined,
      city: String(body.city),
      venueName: String(body.venueName),
      venueAddress: String(body.venueAddress || body.venueName),
      mapUrl: body.mapUrl ? String(body.mapUrl) : undefined,
      primaryColor: body.primaryColor ? String(body.primaryColor) : undefined,
      secondaryColor: body.secondaryColor ? String(body.secondaryColor) : undefined,
      planTier: plan.id,
      hostId: auth.session.userId,
      hostEmail: auth.session.email,
      hostPhone: body.hostPhone ? String(body.hostPhone) : undefined,
      paystackReference: reference,
      tradition: parseTradition(body.tradition),
      weddingMusicStyle:
        body.weddingMusicStyle === "muslim" ||
        body.weddingMusicStyle === "christian" ||
        body.weddingMusicStyle === "general"
          ? body.weddingMusicStyle
          : undefined,
      discountCode: cleanCode,
      discountAmountNgn: evalResult.discountAmountNgn,
    });

    const now = new Date().toISOString();
    await updatePaymentTransaction(reference, {
      status: "verified",
      paidAmountNgn: 0,
      paystackStatus: "discount_100_free",
      fulfilledEntityId: bundle.event.id,
      fulfilledSlug: bundle.event.slug,
      verifiedAt: now,
      fulfilledAt: now,
    }).catch(() => {});

    return NextResponse.json(
      {
        bundle,
        reference,
        discountCode: cleanCode,
        discountAmountNgn: evalResult.discountAmountNgn,
        finalAmountNgn: 0,
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not launch event." },
      { status: 500 }
    );
  }
}
