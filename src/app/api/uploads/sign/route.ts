import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireHostApi } from "@/lib/auth";
import { isSupabaseAuthMode } from "@/lib/security";
import { createServiceClient } from "@/lib/supabase/admin";
import { checkUpload } from "@/lib/upload-rules";

/**
 * Gives the browser a single-use pass to send one file straight to storage, because
 * Vercel refuses request bodies above 4.5MB. The name is random and never overwrites;
 * the bucket itself enforces the allowed types and the largest size.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { type?: unknown; size?: unknown } | null;
  const check = checkUpload(String(body?.type ?? ""), Number(body?.size));
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });

  // Guests may upload gift photos; audio (event music) is host-only.
  if (check.isAudio && !(await requireHostApi()).allowed) {
    return NextResponse.json({ error: "Sign in as the event host to upload music." }, { status: 401 });
  }

  const canSign = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabase = canSign && isSupabaseAuthMode() ? createServiceClient() : null;
  // Without storage (local development) the browser sends the file to /api/uploads instead.
  if (!supabase) return NextResponse.json({ direct: false });

  const name = `${Date.now()}-${crypto.randomBytes(5).toString("hex")}${check.ext}`;
  const path = check.isAudio ? `music/music-${name}` : `gift-${name}`;
  const bucket = supabase.storage.from("event-uploads");
  const { data, error } = await bucket.createSignedUploadUrl(path);
  if (error) {
    return NextResponse.json({ error: "Upload failed. Please try again." }, { status: 502 });
  }
  return NextResponse.json({
    direct: true,
    path,
    token: data.token,
    url: bucket.getPublicUrl(path).data.publicUrl,
  });
}
