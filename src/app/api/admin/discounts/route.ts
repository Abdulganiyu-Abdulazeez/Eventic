import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import {
  createDiscountCode,
  deleteDiscountCode,
  listDiscountCodes,
  updateDiscountCode,
} from "@/lib/store";
import type { DiscountPlanTarget, DiscountType } from "@/lib/types";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.allowed) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 403 });
  }
  const discountCodes = await listDiscountCodes();
  return NextResponse.json({ discountCodes });
}

export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.allowed) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const code = String(body.code || "").trim();
    const description = String(body.description || "").trim();
    const discountType: DiscountType =
      body.discountType === "fixed" ? "fixed" : "percentage";
    const discountValue = Number(body.discountValue);
    const applicablePlans: DiscountPlanTarget[] = Array.isArray(body.applicablePlans)
      ? (body.applicablePlans as DiscountPlanTarget[])
      : ["all"];
    const maxUses =
      body.maxUses !== undefined && body.maxUses !== "" && body.maxUses !== null
        ? Number(body.maxUses)
        : null;
    const expiresAt = body.expiresAt ? new Date(String(body.expiresAt)).toISOString() : null;

    const created = await createDiscountCode({
      code,
      description,
      discountType,
      discountValue,
      applicablePlans,
      maxUses,
      expiresAt,
      isActive: body.isActive ?? true,
    });

    return NextResponse.json({ discountCode: created }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not create discount code." },
      { status: 400 }
    );
  }
}

export async function PATCH(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.allowed) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const id = String(body.id || "").trim();
    if (!id) {
      return NextResponse.json({ error: "Discount code ID is required." }, { status: 400 });
    }

    const updated = await updateDiscountCode(id, {
      description: body.description,
      discountType: body.discountType,
      discountValue:
        body.discountValue !== undefined ? Number(body.discountValue) : undefined,
      applicablePlans: body.applicablePlans,
      maxUses:
        body.maxUses === "" || body.maxUses === null
          ? null
          : body.maxUses !== undefined
          ? Number(body.maxUses)
          : undefined,
      expiresAt:
        body.expiresAt === "" || body.expiresAt === null
          ? null
          : body.expiresAt !== undefined
          ? new Date(String(body.expiresAt)).toISOString()
          : undefined,
      isActive: body.isActive,
    });

    if (!updated) {
      return NextResponse.json({ error: "Discount code not found." }, { status: 404 });
    }
    return NextResponse.json({ discountCode: updated });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not update discount code." },
      { status: 400 }
    );
  }
}

export async function DELETE(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.allowed) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Discount code ID is required." }, { status: 400 });
  }

  const ok = await deleteDiscountCode(id);
  if (!ok) {
    return NextResponse.json({ error: "Discount code not found." }, { status: 404 });
  }
  return NextResponse.json({ deleted: true });
}
