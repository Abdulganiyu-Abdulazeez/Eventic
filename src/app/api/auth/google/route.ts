import { NextResponse } from "next/server";
import { isSupabaseAuthMode } from "@/lib/security";
import { signInOrCreateGoogleUser } from "@/lib/store";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/session";

function localAuthDisabled() {
  return NextResponse.json(
    { error: "This sign-in method is not available." },
    { status: 404 }
  );
}

export async function POST(request: Request) {
  // Legacy local JSON auth is dev-only; Supabase Auth handles this in production.
  if (isSupabaseAuthMode() || process.env.NODE_ENV === "production") {
    return localAuthDisabled();
  }
  try {
    const body = await request.json();
    const email = String(body.email || "").trim().toLowerCase();
    const fullName = String(body.fullName || "").trim();

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "Enter a valid Google email address." },
        { status: 400 }
      );
    }

    const session = await signInOrCreateGoogleUser({
      email,
      fullName: fullName || email.split("@")[0],
    });

    const token = signSessionToken(session);
    const response = NextResponse.json({ user: session });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: false, // dev-only route (disabled in production above)
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Google sign in failed." },
      { status: 500 }
    );
  }
}
