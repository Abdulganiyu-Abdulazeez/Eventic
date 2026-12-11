import { NextResponse } from "next/server";
import { canManageEvent, requireHostApi } from "@/lib/auth";
import { getTierEntitlements } from "@/lib/plan-tiers";
import { addOutfitItem, deleteOutfitItem, getEventBySlug } from "@/lib/store";

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const auth = await requireHostApi();
  if (!auth.allowed || !auth.session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const { slug } = await context.params;
    const bundle = await getEventBySlug(slug);
    if (!bundle) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }
    if (!canManageEvent(auth.session, bundle.event)) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    if (!getTierEntitlements(bundle.event.planTier).canUseAsoEbi) {
      return NextResponse.json(
        {
          error:
            "Aso Ebi & Outfit Booking is locked on Basic. Upgrade to Popular or Grand to unlock it.",
          upgradeRequired: "royal",
        },
        { status: 403 }
      );
    }

    const body = await request.json();
    if (!body.name?.trim()) {
      return NextResponse.json({ error: "Outfit name is required." }, { status: 400 });
    }

    const sizes = Array.isArray(body.availableSizes)
      ? body.availableSizes
      : String(body.availableSizes || "5 Yards, S, M, L, XL")
          .split(",")
          .map((s: string) => s.trim())
          .filter(Boolean);

    const outfit = await addOutfitItem(slug, {
      name: body.name,
      description: body.description,
      audienceTag: body.audienceTag,
      priceNgn: Number(body.priceNgn) || 0,
      imageUrl: body.imageUrl || "",
      availableSizes: sizes,
      stockQuantity: Number(body.stockQuantity) || 50,
      orderDeadline: body.orderDeadline,
    });

    return NextResponse.json({ outfit }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to add outfit item." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const auth = await requireHostApi();
  if (!auth.allowed || !auth.session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const { slug } = await context.params;
    const bundle = await getEventBySlug(slug);
    if (!bundle) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }
    if (!canManageEvent(auth.session, bundle.event)) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    if (!getTierEntitlements(bundle.event.planTier).canUseAsoEbi) {
      return NextResponse.json(
        {
          error:
            "Aso Ebi & Outfit Booking is locked on Basic. Upgrade to Popular or Grand to unlock it.",
          upgradeRequired: "royal",
        },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const outfitId = searchParams.get("outfitId");
    if (!outfitId) {
      return NextResponse.json({ error: "outfitId is required." }, { status: 400 });
    }
    const ok = await deleteOutfitItem(slug, outfitId);
    if (!ok) {
      return NextResponse.json({ error: "Outfit item not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to delete outfit." },
      { status: 500 }
    );
  }
}
