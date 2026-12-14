import { NextResponse } from "next/server";
import { verifyAndFulfillPayment } from "@/lib/payment-recovery";
import { createGiftPledge } from "@/lib/store";

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const body = await request.json();

    if (!body.guestName?.trim() || !body.guestPhone?.trim()) {
      return NextResponse.json(
        { error: "Please enter your name and phone number." },
        { status: 400 }
      );
    }

    if (body.pledgeType === "custom_item" && !body.customItemName?.trim()) {
      return NextResponse.json(
        { error: "Please enter the name of the custom gift you want to bring." },
        { status: 400 }
      );
    }

    // Paid records are only ever created by server-side Paystack verification.
    if (typeof body.paystackReference === "string" && body.paystackReference.trim()) {
      const result = await verifyAndFulfillPayment(body.paystackReference.trim(), {
        fallbackKind: "wishlist_cash",
        fallbackPayload: body,
        fallbackEventSlug: slug,
      });
      return NextResponse.json(result, { status: result.verified ? 201 : 202 });
    }

    const result = await createGiftPledge(slug, {
      giftItemId: body.giftItemId,
      pledgeType: body.pledgeType === "custom_item" ? "custom_item" : "item",
      guestName: body.guestName,
      guestEmail: body.guestEmail,
      guestPhone: body.guestPhone,
      amountNgn: Number(body.amountNgn) || 0,
      promisedDate: body.promisedDate,
      isAnonymous: Boolean(body.isAnonymous),
      customItemName: body.customItemName,
      customItemImageUrl: body.customItemImageUrl,
      note: body.note,
      paymentStatus: "pledged",
    });

    if (!result) {
      return NextResponse.json({ error: "Event or gift item not found." }, { status: 404 });
    }

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to record gift pledge." },
      { status: 500 }
    );
  }
}
