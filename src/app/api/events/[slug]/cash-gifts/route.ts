import { NextResponse } from "next/server";
import { verifyAndFulfillPayment } from "@/lib/payment-recovery";
import { createCashGift } from "@/lib/store";

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const body = await request.json();

    if (!body.guestName?.trim() || !body.guestPhone?.trim() || !Number(body.amountNgn)) {
      return NextResponse.json(
        { error: "Please enter your name, phone number, and gift amount." },
        { status: 400 }
      );
    }

    if (!String(body.message || "").trim()) {
      return NextResponse.json(
        { error: "Please include a short description or message for the celebrant." },
        { status: 400 }
      );
    }

    // Paid records are only ever created by server-side Paystack verification.
    if (typeof body.paystackReference === "string" && body.paystackReference.trim()) {
      const result = await verifyAndFulfillPayment(body.paystackReference.trim(), {
        fallbackKind: "cash_gift",
        fallbackPayload: body,
        fallbackEventSlug: slug,
      });
      return NextResponse.json(result, { status: result.verified ? 201 : 202 });
    }

    const cashGift = await createCashGift(slug, {
      guestName: body.guestName,
      guestEmail: body.guestEmail || "guest@eventic.app",
      guestPhone: body.guestPhone,
      amountNgn: Number(body.amountNgn),
      giftMode: "pledge",
      promisedDate: body.promisedDate,
      isAnonymous: Boolean(body.isAnonymous),
      message: body.message,
      paymentStatus: "pledged",
    });

    if (!cashGift) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }

    return NextResponse.json({ cashGift }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to record cash gift." },
      { status: 500 }
    );
  }
}
