import { NextResponse } from "next/server";
import { verifyEmailUserCode } from "@/lib/store";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/session";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email || "").trim().toLowerCase();
    const code = String(body.code || "").trim();

    if (!email || !code) {
      return NextResponse.json(
        { error: "Email and 6-digit verification code are required." },
        { status: 400 }
      );
    }

    const session = await verifyEmailUserCode(email, code);
    if (!session) {
      return NextResponse.json(
        { error: "Invalid verification code. Double-check and try again." },
        { status: 400 }
      );
    }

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
      { error: error instanceof Error ? error.message : "Verification failed." },
      { status: 500 }
    );
  }
}
