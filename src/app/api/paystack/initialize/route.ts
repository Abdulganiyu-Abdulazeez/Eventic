import { NextResponse } from "next/server";
import { canManageEvent, getCurrentSession } from "@/lib/auth";
import {
  generatePaystackReference,
  initializePaystackTransaction,
} from "@/lib/paystack";
import {
  createPaymentTransaction,
  findDiscountCodeByCode,
  getEventBySlug,
  getPlatformSettings,
} from "@/lib/store";
import { evaluateDiscountForPlan, normalizeDiscountCode } from "@/lib/discounts";
import {
  getUpgradeDifferenceNgn,
  isValidUpgradeTarget,
} from "@/lib/plan-tiers";
import { getPricingPlans, type PaymentTransactionKind, type PlanTier } from "@/lib/types";

function getPublicOrigin(request: Request): string {
  const url = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") || "https";
  if (forwardedHost && !forwardedHost.includes("localhost")) {
    return `${forwardedProto}://${forwardedHost}`;
  }
  if (!url.origin.includes("localhost")) {
    return url.origin;
  }
  const envUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (envUrl && process.env.NODE_ENV === "production" && !envUrl.includes("localhost")) {
    return envUrl.replace(/\/+$/, "");
  }
  return url.origin;
}

function inferKind(prefix?: string, explicitKind?: string): PaymentTransactionKind {
  if (
    explicitKind === "event_checkout" ||
    explicitKind === "plan_upgrade" ||
    explicitKind === "cash_gift" ||
    explicitKind === "wishlist_cash" ||
    explicitKind === "aso_ebi"
  ) {
    return explicitKind;
  }
  if (prefix === "EVT_PLAN") return "event_checkout";
  if (prefix === "EVT_UPG") return "plan_upgrade";
  if (prefix === "EVT_CASH") return "cash_gift";
  if (prefix === "EVT_GIFT") return "wishlist_cash";
  if (prefix === "EVT_ASO") return "aso_ebi";
  return "cash_gift";
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const kind = inferKind(body.prefix, body.kind);
    const eventSlug = body.eventSlug ? String(body.eventSlug).trim() : undefined;
    const payload =
      body.payload && typeof body.payload === "object"
        ? (body.payload as Record<string, unknown>)
        : {};

    let amountNgn = Number(body.amountNgn);
    let email = String(body.email || "").trim() || "guest@eventic.ng";
    let hostUserId: string | undefined;
    let appliedDiscountCode: string | undefined;
    let discountAmountNgn = 0;

    // For event creation checkout, enforce authenticated host, authoritative pricing & discount rules
    if (kind === "event_checkout") {
      const session = await getCurrentSession();
      if (!session) {
        return NextResponse.json(
          { error: "Sign in to your host account to launch an event." },
          { status: 401 }
        );
      }
      hostUserId = session.userId;
      email = session.email || email;

      const settings = await getPlatformSettings();
      if (settings.maintenanceMode) {
        return NextResponse.json(
          { error: "New event signups are temporarily paused for maintenance." },
          { status: 503 }
        );
      }
      const plans = getPricingPlans(settings);
      const tier = (payload.planTier || body.metadata?.planTier || "royal") as PlanTier;
      const plan = plans.find((p) => p.id === tier) ?? plans[1];
      amountNgn = plan.priceNgn;

      const rawCode = String(
        body.discountCode || payload.discountCode || body.metadata?.discountCode || ""
      );
      const cleanCode = normalizeDiscountCode(rawCode);
      if (cleanCode) {
        const discountRecord = await findDiscountCodeByCode(cleanCode);
        const evaluation = evaluateDiscountForPlan(discountRecord, plan.id, plan.priceNgn);
        if (!evaluation.valid) {
          return NextResponse.json(
            { error: evaluation.reason || "Invalid discount code." },
            { status: 400 }
          );
        }
        appliedDiscountCode = evaluation.code;
        discountAmountNgn = evaluation.discountAmountNgn;
        amountNgn = evaluation.finalAmountNgn;

        // Safety guard: NEVER call Paystack when final amount is ₦0 (100% discount)
        if (amountNgn === 0) {
          return NextResponse.json(
            {
              error:
                "This discount covers 100% of the plan. Use the free launch button — no card checkout needed.",
              isFreeDiscount: true,
            },
            { status: 400 }
          );
        }
      }
    }

    // For in-dashboard tier upgrades, enforce host access + price difference calculation
    if (kind === "plan_upgrade") {
      const session = await getCurrentSession();
      if (!session) {
        return NextResponse.json(
          { error: "Sign in to your host account to upgrade your event plan." },
          { status: 401 }
        );
      }
      if (!eventSlug) {
        return NextResponse.json(
          { error: "Missing event slug for upgrade." },
          { status: 400 }
        );
      }
      const bundle = await getEventBySlug(eventSlug);
      if (!bundle) {
        return NextResponse.json({ error: "Event not found." }, { status: 404 });
      }
      if (!canManageEvent(session, bundle.event)) {
        return NextResponse.json({ error: "Forbidden." }, { status: 403 });
      }

      const targetTier = String(
        payload.targetTier || body.metadata?.targetTier || ""
      ) as PlanTier;
      if (
        (targetTier !== "royal" && targetTier !== "grand") ||
        !isValidUpgradeTarget(bundle.event.planTier, targetTier)
      ) {
        return NextResponse.json(
          { error: "Choose a higher plan tier to upgrade to." },
          { status: 400 }
        );
      }

      hostUserId = session.userId;
      email = session.email || email;

      const settings = await getPlatformSettings();
      const diffNgn = getUpgradeDifferenceNgn(
        bundle.event.planTier,
        targetTier,
        settings
      );
      amountNgn = diffNgn;

      const rawCode = String(
        body.discountCode || payload.discountCode || body.metadata?.discountCode || ""
      );
      const cleanCode = normalizeDiscountCode(rawCode);
      if (cleanCode) {
        const discountRecord = await findDiscountCodeByCode(cleanCode);
        const evaluation = evaluateDiscountForPlan(
          discountRecord,
          targetTier,
          diffNgn
        );
        if (!evaluation.valid) {
          return NextResponse.json(
            { error: evaluation.reason || "Invalid discount code." },
            { status: 400 }
          );
        }
        appliedDiscountCode = evaluation.code;
        discountAmountNgn = evaluation.discountAmountNgn;
        amountNgn = evaluation.finalAmountNgn;

        if (amountNgn === 0) {
          return NextResponse.json(
            {
              error:
                "This discount covers 100% of the upgrade fee. Complete the free upgrade directly.",
              isFreeDiscount: true,
            },
            { status: 400 }
          );
        }
      }
    }

    if (!amountNgn || amountNgn < 100) {
      return NextResponse.json(
        { error: "Amount must be at least ₦100." },
        { status: 400 }
      );
    }

    // Enforce compulsory sender description when a guest sends a cash gift
    const senderDescription = String(
      payload.message || payload.note || payload.deliveryNote || ""
    ).trim();
    if (kind === "cash_gift" && !senderDescription) {
      return NextResponse.json(
        { error: "Please enter a short description or message for the celebrant before paying." },
        { status: 400 }
      );
    }

    // Route guest cash gifts & Aso Ebi directly to the celebrant's bank subaccount (0% cut)
    let subaccountCode: string | undefined;
    let eventTitleForMeta: string | undefined;
    if (eventSlug && kind !== "event_checkout" && kind !== "plan_upgrade") {
      const bundle = await getEventBySlug(eventSlug);
      eventTitleForMeta = bundle?.event.title;
      const code = bundle?.event.bankDetails?.subaccountCode;
      if (code && !bundle?.event.isDemo && !code.startsWith("ACCT_demo")) {
        subaccountCode = code;
      }
    }

    const reference = generatePaystackReference(body.prefix || "EVT");
    const origin = getPublicOrigin(request);
    const returnTo =
      typeof body.returnTo === "string" && body.returnTo.startsWith("/")
        ? body.returnTo
        : kind === "event_checkout"
        ? "/dashboard"
        : kind === "plan_upgrade" && eventSlug
        ? `/dashboard/${eventSlug}`
        : eventSlug
        ? `/${eventSlug}`
        : "/";

    // Always route Paystack redirect through our resilient server callback first
    const callbackUrl = `${origin}/api/paystack/callback?returnTo=${encodeURIComponent(
      returnTo
    )}`;

    // 1. Persist transaction intent in our server-side ledger BEFORE opening Paystack
    await createPaymentTransaction({
      reference,
      kind,
      expectedAmountNgn: amountNgn,
      hostUserId,
      customerEmail: email,
      eventSlug,
      discountCode: appliedDiscountCode,
      discountAmountNgn,
      payload: {
        ...payload,
        ...(appliedDiscountCode
          ? { discountCode: appliedDiscountCode, discountAmountNgn }
          : {}),
      },
    });

    // Build Paystack custom_fields so sender name & description appear in Paystack Dashboard & receipts
    const customFields: Array<{
      display_name: string;
      variable_name: string;
      value: string;
    }> = [];
    if (eventTitleForMeta) {
      customFields.push({
        display_name: "Event",
        variable_name: "event_title",
        value: eventTitleForMeta,
      });
    }
    if (typeof payload.guestName === "string" && payload.guestName.trim()) {
      customFields.push({
        display_name: "Sender Name",
        variable_name: "sender_name",
        value: payload.guestName.trim(),
      });
    }
    if (senderDescription) {
      customFields.push({
        display_name: "Transfer Description",
        variable_name: "sender_description",
        value: senderDescription.slice(0, 240),
      });
    }
    if (typeof payload.guestPhone === "string" && payload.guestPhone.trim()) {
      customFields.push({
        display_name: "Sender Phone",
        variable_name: "sender_phone",
        value: payload.guestPhone.trim(),
      });
    }

    // 2. Initialize Paystack transaction
    const init = await initializePaystackTransaction({
      email,
      amountNgn,
      reference,
      callbackUrl,
      subaccountCode,
      metadata: {
        ...(body.metadata || {}),
        kind,
        eventSlug,
        description: senderDescription || undefined,
        senderName:
          typeof payload.guestName === "string" ? payload.guestName.trim() : undefined,
        autoPayoutSubaccount: subaccountCode,
        ...(customFields.length > 0 ? { custom_fields: customFields } : {}),
      },
    });

    return NextResponse.json(init, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not start online checkout.",
      },
      { status: 500 }
    );
  }
}
