import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import {
  addOrPromoteAdminAccount,
  listAdminAccounts,
  removeAdminAccount,
  setAdminAccountStatus,
} from "@/lib/store";
import type { AdminAccountStatus, AdminRoleLevel } from "@/lib/types";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.allowed) {
    return NextResponse.json({ error: auth.reason || "Admin access only." }, { status: 403 });
  }
  const admins = await listAdminAccounts();
  return NextResponse.json({ admins });
}

export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.allowed || !auth.session) {
    return NextResponse.json({ error: auth.reason || "Admin access only." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const email = String(body.email || "").trim().toLowerCase();
    const fullName = String(body.fullName || "").trim();
    const password = typeof body.password === "string" ? body.password : "";
    const roleLevel: AdminRoleLevel =
      body.roleLevel === "super_admin" ? "super_admin" : "admin";

    if (!email || !email.includes("@")) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }
    if (password && password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters." },
        { status: 400 }
      );
    }

    const admin = await addOrPromoteAdminAccount({
      email,
      fullName: fullName || email.split("@")[0],
      password: password || undefined,
      roleLevel,
      addedByEmail: auth.session.email,
    });

    return NextResponse.json({ admin }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not add admin." },
      { status: 400 }
    );
  }
}

export async function PATCH(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.allowed) {
    return NextResponse.json({ error: auth.reason || "Admin access only." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const adminId = String(body.id || "").trim();
    const status: AdminAccountStatus = body.status === "revoked" ? "revoked" : "active";

    if (!adminId) {
      return NextResponse.json({ error: "Admin ID is required." }, { status: 400 });
    }

    const updated = await setAdminAccountStatus(adminId, status);
    if (!updated) {
      return NextResponse.json({ error: "Admin account not found." }, { status: 404 });
    }
    return NextResponse.json({ admin: updated });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not update admin." },
      { status: 400 }
    );
  }
}

export async function DELETE(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.allowed) {
    return NextResponse.json({ error: auth.reason || "Admin access only." }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const adminId = searchParams.get("id");
    if (!adminId) {
      return NextResponse.json({ error: "Admin ID is required." }, { status: 400 });
    }

    const ok = await removeAdminAccount(adminId);
    if (!ok) {
      return NextResponse.json({ error: "Admin account not found." }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not remove admin." },
      { status: 400 }
    );
  }
}
