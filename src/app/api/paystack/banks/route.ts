import { NextResponse } from "next/server";
import { listNigerianBanks } from "@/lib/paystack";

export async function GET() {
  const banks = await listNigerianBanks();
  return NextResponse.json({ banks });
}
