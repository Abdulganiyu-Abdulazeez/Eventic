import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentSession();
  return NextResponse.json({ user });
}
