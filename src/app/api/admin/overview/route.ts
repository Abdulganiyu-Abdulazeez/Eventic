import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import {
  getPlatformSettings,
  listDiscountCodes,
  listEvents,
  listHostAccounts,
} from "@/lib/store";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.allowed) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 403 });
  }

  const [events, hosts, settings, discountCodes] = await Promise.all([
    listEvents(),
    listHostAccounts(),
    getPlatformSettings(),
    listDiscountCodes(),
  ]);

  return NextResponse.json({ events, hosts, settings, discountCodes });
}
