import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { verifyAndFulfillPayment } from "@/lib/payment-recovery";
import type { PaymentTransactionKind } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const reference = String(body.reference || "").trim();
    if (!reference) {
      return NextResponse.json({ error: "Reference is required." }, { status: 400 });
    }

    const session = await getCurrentSession();
    const result = await verifyAndFulfillPayment(reference, {
      session,
      fallbackKind: body.kind as PaymentTransactionKind | undefined,
      fallbackPayload:
        body.payload && typeof body.payload === "object"
          ? (body.payload as Record<string, unknown>)
          : undefined,
      fallbackEventSlug: body.eventSlug ? String(body.eventSlug) : undefined,
    });

    // 202 signals temporary gateway/network retryability (never a lost payment)
    const status = result.state === "verifying" ? 202 : 200;
    return NextResponse.json(result, { status });
  } catch (error) {
    return NextResponse.json(
      {
        verified: false,
        state: "verifying",
        retryable: true,
        error:
          error instanceof Error
            ? error.message
            : "Temporary error verifying payment. Please retry.",
      },
      { status: 202 }
    );
  }
}
