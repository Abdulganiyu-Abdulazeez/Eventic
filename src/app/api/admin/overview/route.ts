import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import {
  getPlatformSettings,
  listAdminAccounts,
  listDiscountCodes,
  listEvents,
  listHostAccounts,
} from "@/lib/store";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.allowed) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 403 });
  }

  const [events, hosts, settings, discountCodes, admins] = await Promise.all([
    listEvents(),
    listHostAccounts(),
    getPlatformSettings(),
    listDiscountCodes(),
    listAdminAccounts(),
  ]);

  return NextResponse.json({ events, hosts, settings, discountCodes, admins });
}
