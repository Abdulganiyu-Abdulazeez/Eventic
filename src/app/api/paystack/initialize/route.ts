import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import {
  generatePaystackReference,
  initializePaystackTransaction,
} from "@/lib/paystack";
import {
  createPaymentTransaction,
  getEventBySlug,
  getPlatformSettings,
} from "@/lib/store";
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
    explicitKind === "cash_gift" ||
    explicitKind === "wishlist_cash" ||
    explicitKind === "aso_ebi"
  ) {
    return explicitKind;
  }
  if (prefix === "EVT_PLAN") return "event_checkout";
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

    // For event creation checkout, enforce authenticated host & authoritative server pricing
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
    }

    if (!amountNgn || amountNgn < 100) {
      return NextResponse.json(
        { error: "Amount must be at least ₦100." },
        { status: 400 }
      );
    }

    // Route guest cash gifts & Aso Ebi directly to the celebrant's bank subaccount (0% cut)
    let subaccountCode: string | undefined;
    if (eventSlug && kind !== "event_checkout") {
      const bundle = await getEventBySlug(eventSlug);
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
      payload,
    });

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
        autoPayoutSubaccount: subaccountCode,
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
