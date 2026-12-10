import { NextResponse } from "next/server";
import { requireHostApi } from "@/lib/auth";
import { reconcileHostPendingPayments } from "@/lib/payment-recovery";

/**
 * Re-checks all pending/verifying event payments for the authenticated host
 * directly against Paystack's official verify endpoint so money never goes missing.
 */
export async function POST() {
  const auth = await requireHostApi();
  if (!auth.allowed || !auth.session) {
    return NextResponse.json(
      { error: auth.reason || "Sign in required." },
      { status: 401 }
    );
  }

  try {
    const summary = await reconcileHostPendingPayments(auth.session);
    return NextResponse.json(summary, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not reconcile pending payments right now.",
      },
      { status: 500 }
    );
  }
}
