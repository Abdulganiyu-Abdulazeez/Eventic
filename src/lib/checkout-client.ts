import type { PaymentTransactionKind } from "@/lib/types";

export interface DirectCheckoutOptions {
  email: string;
  amountNgn: number;
  eventSlug?: string;
  prefix?: string;
  kind?: PaymentTransactionKind;
  payload?: Record<string, unknown>;
  returnTo?: string;
  metadata?: Record<string, unknown>;
  discountCode?: string;
  onBeforeRedirect?: (reference: string) => void;
}

export interface DirectCheckoutResult {
  redirected: boolean;
  reference: string;
  fulfilledSlug?: string;
}

/**
 * Initializes payment in the server ledger and redirects straight to Paystack's
 * hosted checkout page (no intermediate pre-Paystack modal).
 * In local offline simulator mode (no PAYSTACK_SECRET_KEY), verifies automatically.
 */
export async function startDirectCheckout(
  options: DirectCheckoutOptions
): Promise<DirectCheckoutResult> {
  const targetReturn =
    options.returnTo ||
    (typeof window !== "undefined" ? window.location.pathname : "/dashboard");

  const initRes = await fetch("/api/paystack/initialize", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: options.email || "guest@eventic.ng",
      amountNgn: options.amountNgn,
      eventSlug: options.eventSlug,
      prefix: options.prefix || "EVT",
      kind: options.kind,
      payload: options.payload,
      returnTo: targetReturn,
      metadata: options.metadata,
      discountCode: options.discountCode,
    }),
  });

  const initData = await initRes.json();
  if (!initRes.ok) {
    throw new Error(initData.error || "Unable to start online checkout.");
  }

  const reference = String(initData.reference || "");

  if (initData.mode === "live" && initData.authorizationUrl) {
    try {
      localStorage.setItem(
        "eventic_last_payment_ref",
        JSON.stringify({
          reference,
          kind: options.kind,
          eventSlug: options.eventSlug,
          createdAt: Date.now(),
        })
      );
    } catch {
      // ignore storage quota
    }
    options.onBeforeRedirect?.(reference);
    window.location.href = initData.authorizationUrl;
    return { redirected: true, reference };
  }

  // Offline local dev simulator mode (when PAYSTACK_SECRET_KEY is not set)
  for (let attempt = 1; attempt <= 3; attempt++) {
    const verifyRes = await fetch("/api/paystack/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reference,
        kind: options.kind,
        payload: options.payload,
        eventSlug: options.eventSlug,
      }),
    });
    const verifyData = await verifyRes.json();

    if (verifyData.verified) {
      return {
        redirected: false,
        reference,
        fulfilledSlug: verifyData.fulfilledSlug,
      };
    }

    if (verifyData.state === "verifying" && attempt < 3) {
      await new Promise((r) => setTimeout(r, 1000 * attempt));
      continue;
    }

    throw new Error(
      verifyData.message || "Payment verification failed. Please retry."
    );
  }

  throw new Error("Could not verify payment. Please retry.");
}
