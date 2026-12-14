import { NextResponse } from "next/server";
import { isSupabaseAuthMode, safeRelativePath } from "@/lib/security";
import { authenticateEmailUser } from "@/lib/store";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/session";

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
    const password = String(body.password || "");
    const requireAdmin = Boolean(body.requireAdmin);
    const next = safeRelativePath(body.next, "/dashboard");

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    const result = await authenticateEmailUser(email, password);
    if (result.status === "invalid") {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    if (result.status === "unverified") {
      const verificationUrl = `/auth/callback?local_token=${encodeURIComponent(
        result.verificationCode
      )}&email=${encodeURIComponent(result.email)}&next=${encodeURIComponent(next)}`;
      return NextResponse.json(
        {
          error: "Verify your email link before signing in.",
          requiresVerification: true,
          email: result.email,
          verificationUrl,
        },
        { status: 403 }
      );
    }

    if (requireAdmin && result.session.role !== "admin") {
      return NextResponse.json(
        { error: "This portal is restricted to platform administrators." },
        { status: 403 }
      );
    }

    const token = signSessionToken(result.session);
    const response = NextResponse.json({ user: result.session });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Sign in failed." },
      { status: 500 }
    );
  }
}
