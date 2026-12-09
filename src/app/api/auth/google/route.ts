import { NextResponse } from "next/server";
import { signInOrCreateGoogleUser } from "@/lib/store";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/session";

export async function POST(request: Request) {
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
      secure: process.env.NODE_ENV === "production",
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
