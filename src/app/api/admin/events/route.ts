import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { deleteEventBySlug, updateEvent } from "@/lib/store";

export async function PATCH(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.allowed) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 403 });
  }

  try {
    const body = await request.json();
    if (!body.slug) {
      return NextResponse.json({ error: "slug is required." }, { status: 400 });
    }
    const updated = await updateEvent(body.slug, {
      isPublished: body.isPublished,
      planTier: body.planTier,
      paymentStatus: body.paymentStatus,
    });
    if (!updated) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }
    return NextResponse.json({ bundle: updated });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update event." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.allowed) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const slug = searchParams.get("slug");
    if (!slug) {
      return NextResponse.json({ error: "slug is required." }, { status: 400 });
    }
    const deleted = await deleteEventBySlug(slug);
    if (!deleted) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to delete event." },
      { status: 500 }
    );
  }
}
