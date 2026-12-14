import { NextResponse } from "next/server";
import { canManageEvent, requireHostApi } from "@/lib/auth";
import { addCatalogGifts, addWishlistGift, deleteWishlistGift, getEventBySlug } from "@/lib/store";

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

    const body = await request.json();

    // Bulk-add items from the Eventic gift catalog (artwork included)
    if (Array.isArray(body.catalogIds)) {
      const ids = (body.catalogIds as unknown[])
        .filter((id): id is string => typeof id === "string")
        .slice(0, 100);
      const gifts = await addCatalogGifts(slug, ids);
      return NextResponse.json({ gifts }, { status: 201 });
    }

    if (!body.title?.trim()) {
      return NextResponse.json({ error: "Gift title is required." }, { status: 400 });
    }

    const gift = await addWishlistGift(slug, {
      title: body.title,
      description: body.description,
      category: body.category,
      estimatedPriceNgn: Number(body.estimatedPriceNgn) || 0,
      imageUrl: body.imageUrl || "",
      storeUrl: body.storeUrl,
      quantityNeeded: Number(body.quantityNeeded) || 1,
    });

    return NextResponse.json({ gift }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to add gift item." },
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

    const { searchParams } = new URL(request.url);
    const giftId = searchParams.get("giftId");
    if (!giftId) {
      return NextResponse.json({ error: "giftId is required." }, { status: 400 });
    }
    const deleted = await deleteWishlistGift(slug, giftId);
    if (!deleted) {
      return NextResponse.json({ error: "Gift item not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to delete gift." },
      { status: 500 }
    );
  }
}
