import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import {
  createHostAccount,
  deleteHostAccount,
  listHostAccounts,
  updateHostAccount,
} from "@/lib/store";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.allowed) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 403 });
  }
  const hosts = await listHostAccounts();
  return NextResponse.json({ hosts });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body.fullName?.trim() || !body.email?.trim()) {
      return NextResponse.json(
        { error: "Full name and email are required." },
        { status: 400 }
      );
    }

    // Public signup requests are always created as pending unless authenticated as admin
    const auth = await requireAdminApi();
    const status = auth.allowed ? body.status : "pending";

    const host = await createHostAccount({
      fullName: body.fullName,
      email: body.email,
      phone: body.phone || "",
      city: body.city,
      plannedEventType: body.plannedEventType,
      planTier: body.planTier,
      status,
      notes: body.notes,
    });

    return NextResponse.json({ host }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create host." },
      { status: 500 }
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
    if (!body.hostId) {
      return NextResponse.json({ error: "hostId is required." }, { status: 400 });
    }

    const updated = await updateHostAccount(body.hostId, {
      status: body.status,
      planTier: body.planTier,
      notes: body.notes,
      fullName: body.fullName,
      phone: body.phone,
      city: body.city,
    });

    if (!updated) {
      return NextResponse.json({ error: "Host account not found." }, { status: 404 });
    }

    return NextResponse.json({ host: updated });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update host." },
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
    const hostId = searchParams.get("hostId");
    if (!hostId) {
      return NextResponse.json({ error: "hostId is required." }, { status: 400 });
    }
    const ok = await deleteHostAccount(hostId);
    if (!ok) {
      return NextResponse.json({ error: "Host not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to delete host." },
      { status: 500 }
    );
  }
}
