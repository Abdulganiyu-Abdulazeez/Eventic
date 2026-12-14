import { NextResponse } from "next/server";
import { isSupabaseAuthMode } from "@/lib/security";
import { resetPasswordWithOtp } from "@/lib/store";

function localAuthDisabled() {
  return NextResponse.json(
    { error: "This sign-in method is not available." },
    { status: 404 }
  );
}

export async function POST(request: Request) {
  // Legacy local JSON auth is dev-only; Supabase Auth handles this in production.
  if (isSupabaseAuthMode()) {
    return localAuthDisabled();
  }
  try {
    const body = await request.json();
    const email = String(body.email || "").trim().toLowerCase();
    const code = String(body.code || "").trim();
    const newPassword = String(body.newPassword || "");

    if (!email || !code || newPassword.length < 6) {
      return NextResponse.json(
        { error: "Enter your email, OTP code, and a new password of at least 6 characters." },
        { status: 400 }
      );
    }

    const result = await resetPasswordWithOtp({ email, code, newPassword });
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error || "Could not update password." },
        { status: 400 }
      );
    }

    return NextResponse.json({ updated: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Password reset failed." },
      { status: 500 }
    );
  }
}
