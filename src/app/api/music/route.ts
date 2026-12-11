import { NextResponse } from "next/server";
import { listStoryMusic } from "@/lib/store";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q") || undefined;
  const category = searchParams.get("category") || undefined;

  const tracks = await listStoryMusic({
    includeInactive: false,
    query,
    category,
  });

  return NextResponse.json({ tracks });
}
