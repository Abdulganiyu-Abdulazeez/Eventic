import { NextResponse } from "next/server";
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

    const cashGift = await createCashGift(slug, {
      guestName: body.guestName,
      guestEmail: body.guestEmail || "guest@eventic.app",
      guestPhone: body.guestPhone,
      amountNgn: Number(body.amountNgn),
      giftMode: body.giftMode === "instant_pay" ? "instant_pay" : "pledge",
      promisedDate: body.promisedDate,
      isAnonymous: Boolean(body.isAnonymous),
      message: body.message,
      paymentStatus: body.paymentStatus,
      paystackReference: body.paystackReference,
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
