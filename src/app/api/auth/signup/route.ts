import { NextResponse } from "next/server";
import { isSupabaseAuthMode, safeRelativePath } from "@/lib/security";
import { registerEmailUser } from "@/lib/store";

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
    const fullName = String(body.fullName || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const phone = String(body.phone || "").trim();
    const password = String(body.password || "");
    const next = safeRelativePath(body.next, "/dashboard");

    if (!fullName || !email || password.length < 6) {
      return NextResponse.json(
        { error: "Enter your full name, email, and a password of at least 6 characters." },
        { status: 400 }
      );
    }

    const { verificationCode } = await registerEmailUser({
      fullName,
      email,
      phone,
      password,
    });

    const verificationUrl = `/auth/callback?local_token=${encodeURIComponent(
      verificationCode
    )}&email=${encodeURIComponent(email)}&next=${encodeURIComponent(next)}`;

    return NextResponse.json(
      {
        requiresVerification: true,
        email,
        verificationUrl,
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Signup failed." },
      { status: 400 }
    );
  }
}
