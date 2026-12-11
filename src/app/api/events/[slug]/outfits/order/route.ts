import { NextResponse } from "next/server";
import { getTierEntitlements } from "@/lib/plan-tiers";
import { createOutfitOrder, getEventBySlug } from "@/lib/store";

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const bundle = await getEventBySlug(slug);
    if (!bundle) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }
    if (
      !getTierEntitlements(bundle.event.planTier).canUseAsoEbi ||
      !bundle.event.enableOutfitBooking
    ) {
      return NextResponse.json(
        { error: "Outfit booking is not enabled for this event." },
        { status: 403 }
      );
    }

    const body = await request.json();

    if (
      !body.outfitItemId ||
      !body.guestName?.trim() ||
      !body.guestPhone?.trim() ||
      !body.sizeOrOption?.trim()
    ) {
      return NextResponse.json(
        { error: "Please select a size/option and enter your name and phone number." },
        { status: 400 }
      );
    }

    const order = await createOutfitOrder(slug, {
      outfitItemId: body.outfitItemId,
      guestName: body.guestName,
      guestEmail: body.guestEmail || "guest@eventic.app",
      guestPhone: body.guestPhone,
      sizeOrOption: body.sizeOrOption,
      quantity: Number(body.quantity) || 1,
      deliveryNote: body.deliveryNote,
      paymentStatus: body.paymentStatus || "paid",
      paystackReference: body.paystackReference,
    });

    if (!order) {
      return NextResponse.json({ error: "Event or outfit item not found." }, { status: 404 });
    }

    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to book outfit." },
      { status: 500 }
    );
  }
}
