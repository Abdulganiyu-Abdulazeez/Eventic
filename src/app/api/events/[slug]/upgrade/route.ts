import { NextResponse } from "next/server";
import { canManageEvent, requireHostApi } from "@/lib/auth";
import { evaluateDiscountForPlan, normalizeDiscountCode } from "@/lib/discounts";
import {
  getTierEntitlements,
  getUpgradeDifferenceNgn,
  getUpgradeOptions,
  isValidUpgradeTarget,
} from "@/lib/plan-tiers";
import {
  findDiscountCodeByCode,
  getEventBySlug,
  getPlatformSettings,
  redeemDiscountCodeUsage,
  upgradeEventPlan,
} from "@/lib/store";
import type { PlanTier } from "@/lib/types";

/**
 * GET /api/events/[slug]/upgrade
 * Returns live upgrade options (tier price difference) and optional discount quote.
 */
export async function GET(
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

  const { slug } = await context.params;
  const bundle = await getEventBySlug(slug);
  if (!bundle) {
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  }
  if (!canManageEvent(auth.session, bundle.event)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const settings = await getPlatformSettings();
  const options = getUpgradeOptions(bundle.event.planTier, settings);
  const entitlements = getTierEntitlements(bundle.event.planTier);

  const { searchParams } = new URL(request.url);
  const targetTier = (searchParams.get("targetTier") || "") as PlanTier;
  const rawCode = searchParams.get("discountCode") || "";

  let discountQuote = null;
  if (
    (targetTier === "royal" || targetTier === "grand") &&
    isValidUpgradeTarget(bundle.event.planTier, targetTier) &&
    rawCode.trim()
  ) {
    const diffNgn = getUpgradeDifferenceNgn(
      bundle.event.planTier,
      targetTier,
      settings
    );
    const cleanCode = normalizeDiscountCode(rawCode);
    const record = await findDiscountCodeByCode(cleanCode);
    discountQuote = evaluateDiscountForPlan(record, targetTier, diffNgn);
  }

  return NextResponse.json({
    currentTier: bundle.event.planTier,
    entitlements,
    options,
    discountQuote,
  });
}

/**
 * POST /api/events/[slug]/upgrade
 * Completes a ₦0 (100% discount) tier upgrade directly without calling Paystack.
 */
export async function POST(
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
    const bundle = await getEventBySlug(slug);
    if (!bundle) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }
    if (!canManageEvent(auth.session, bundle.event)) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    const body = await request.json();
    const targetTier = String(body.targetTier || "") as PlanTier;
    const cleanCode = normalizeDiscountCode(String(body.discountCode || ""));

    if (
      (targetTier !== "royal" && targetTier !== "grand") ||
      !isValidUpgradeTarget(bundle.event.planTier, targetTier)
    ) {
      return NextResponse.json(
        { error: "Select a higher plan tier to upgrade to." },
        { status: 400 }
      );
    }

    const settings = await getPlatformSettings();
    const diffNgn = getUpgradeDifferenceNgn(
      bundle.event.planTier,
      targetTier,
      settings
    );

    if (diffNgn > 0) {
      if (!cleanCode) {
        return NextResponse.json(
          { error: "Complete online payment or apply a 100% discount code to upgrade." },
          { status: 400 }
        );
      }
      const record = await findDiscountCodeByCode(cleanCode);
      const evaluation = evaluateDiscountForPlan(record, targetTier, diffNgn);
      if (!evaluation.valid || !evaluation.isFree || evaluation.finalAmountNgn !== 0) {
        return NextResponse.json(
          {
            error:
              evaluation.reason ||
              "This discount does not reduce the upgrade balance to ₦0. Use card checkout instead.",
          },
          { status: 400 }
        );
      }
      // Atomically consume one redemption; refuse if the code hit its limit meanwhile
      const redeemed = await redeemDiscountCodeUsage(cleanCode).catch(() => false);
      if (!redeemed) {
        return NextResponse.json(
          { error: "This discount code is no longer available or has reached its limit." },
          { status: 409 }
        );
      }
    }

    const upgraded = await upgradeEventPlan(bundle.event.slug, targetTier);
    return NextResponse.json({ bundle: upgraded }, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Could not complete tier upgrade.",
      },
      { status: 500 }
    );
  }
}
