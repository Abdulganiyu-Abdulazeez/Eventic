import { NextResponse } from "next/server";
import { isSupabaseAuthMode } from "@/lib/security";
import { requestPasswordResetOtp } from "@/lib/store";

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

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "Enter a valid email address." },
        { status: 400 }
      );
    }

    const result = await requestPasswordResetOtp(email);
    return NextResponse.json({
      sent: result.sent,
      devResetOtp: process.env.NODE_ENV === "production" ? undefined : result.devOtp,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not send reset OTP." },
      { status: 500 }
    );
  }
}
