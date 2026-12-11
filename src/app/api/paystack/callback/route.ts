import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { verifyAndFulfillPayment } from "@/lib/payment-recovery";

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

/**
 * Resilient Paystack Callback URL (e.g. https://useeventic.vercel.app/api/paystack/callback).
 * Double-checks payment directly with Paystack's verify endpoint, fulfills idempotently from
 * the server-side ledger, and ALWAYS preserves `reference` on transient network errors so the
 * destination page can automatically re-verify without losing the payment.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const origin = getPublicOrigin(request);
  const reference = searchParams.get("reference") || searchParams.get("trxref");
  const returnTo = searchParams.get("returnTo") || "/dashboard";
  const safeReturn = returnTo.startsWith("/") ? returnTo : "/dashboard";

  if (!reference) {
    return NextResponse.redirect(new URL(safeReturn, origin));
  }

  try {
    const session = await getCurrentSession();
    const result = await verifyAndFulfillPayment(reference, { session });

    // If a host just paid to launch an event and it succeeded, send them straight to their full dashboard!
    if (result.verified && result.kind === "event_checkout" && result.fulfilledSlug) {
      const dashTarget = new URL(`/dashboard/${result.fulfilledSlug}`, origin);
      dashTarget.searchParams.set("welcome", "1");
      dashTarget.searchParams.set("reference", reference);
      return NextResponse.redirect(dashTarget);
    }

    // If a host just upgraded an event plan, redirect back with upgraded=1 banner
    if (result.verified && result.kind === "plan_upgrade" && result.fulfilledSlug) {
      const dashTarget = new URL(`/dashboard/${result.fulfilledSlug}`, origin);
      dashTarget.searchParams.set("upgraded", "1");
      dashTarget.searchParams.set("reference", reference);
      return NextResponse.redirect(dashTarget);
    }

    const target = new URL(safeReturn, origin);
    target.searchParams.set("reference", reference);
    target.searchParams.set(
      "payment",
      result.verified ? "success" : result.state === "verifying" ? "verifying" : "failed"
    );
    return NextResponse.redirect(target);
  } catch {
    // NEVER drop `reference` on error so the UI auto-retries verification
    const target = new URL(safeReturn, origin);
    target.searchParams.set("reference", reference);
    target.searchParams.set("payment", "verifying");
    return NextResponse.redirect(target);
  }
}
