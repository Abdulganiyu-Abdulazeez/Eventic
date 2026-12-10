import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { verifyEmailUserCode } from "@/lib/store";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/session";

function getPublicOrigin(request: Request): string {
  const url = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") || "https";
  if (forwardedHost && !forwardedHost.includes("localhost")) {
    return `${forwardedProto}://${forwardedHost}`;
  }
  if (!url.origin.includes("localhost")) {
    return url.origin;
  }
  const envUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (envUrl && process.env.NODE_ENV === "production" && !envUrl.includes("localhost")) {
    return envUrl.replace(/\/+$/, "");
  }
  return url.origin;
}

/**
 * Handles:
 * 1. Supabase Auth email verification links (?code=... OR ?token_hash=...&type=...)
 * 2. Supabase Google OAuth PKCE callbacks (?code=...)
 * 3. Local dev verification links (?local_token=...&email=...)
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const origin = getPublicOrigin(request);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const typeParam = searchParams.get("type") as EmailOtpType | null;
  const localToken = searchParams.get("local_token");
  const localEmail = searchParams.get("email");
  const oauthError = searchParams.get("error");
  const oauthErrorDesc = searchParams.get("error_description");
  const next = searchParams.get("next") || "/dashboard";
  const safeNext = next.startsWith("/") ? next : "/dashboard";

  if (oauthError) {
    const loginUrl = new URL("/login", origin);
    loginUrl.searchParams.set("error", oauthErrorDesc || oauthError);
    loginUrl.searchParams.set("next", safeNext);
    return NextResponse.redirect(loginUrl);
  }

  // Local dev mode email verification link (no OTP required)
  if (localToken && localEmail) {
    const session = await verifyEmailUserCode(localEmail, localToken);
    if (session) {
      const token = signSessionToken(session);
      const target = new URL(safeNext, origin);
      target.searchParams.set("verified", "1");
      const response = NextResponse.redirect(target);
      response.cookies.set(SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
      return response;
    }
    const loginUrl = new URL("/login", origin);
    loginUrl.searchParams.set("error", "Verification link expired. Please sign in or request a new link.");
    return NextResponse.redirect(loginUrl);
  }

  const supabase = await createClient();

  if (supabase && code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data?.user) {
      await supabase.rpc("sync_verified_host_account", {
        p_full_name: (data.user.user_metadata?.full_name as string) || null,
        p_phone: (data.user.user_metadata?.phone as string) || null,
      });
      const target = new URL(safeNext, origin);
      target.searchParams.set("verified", "1");
      return NextResponse.redirect(target);
    }

    // If user clicked the email confirmation link in a different browser/tab
    // where the PKCE verifier cookie wasn't present, their email is often already confirmed.
    const loginUrl = new URL("/login", origin);
    loginUrl.searchParams.set("verified", "1");
    loginUrl.searchParams.set("next", safeNext);
    return NextResponse.redirect(loginUrl);
  }

  if (supabase && tokenHash && typeParam) {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: typeParam,
    });
    if (!error && data?.user) {
      if (typeParam === "recovery") {
        const resetPath = safeNext.startsWith("/admin") ? "/admin/login" : "/login";
        const resetUrl = new URL(resetPath, origin);
        resetUrl.searchParams.set("mode", "set_new_password");
        return NextResponse.redirect(resetUrl);
      }
      await supabase.rpc("sync_verified_host_account", {
        p_full_name: (data.user.user_metadata?.full_name as string) || null,
        p_phone: (data.user.user_metadata?.phone as string) || null,
      });
      const target = new URL(safeNext, origin);
      target.searchParams.set("verified", "1");
      return NextResponse.redirect(target);
    }
  }

  const loginUrl = new URL("/login", origin);
  loginUrl.searchParams.set("error", "Could not verify link. Please sign in or request a fresh verification email.");
  loginUrl.searchParams.set("next", safeNext);
  return NextResponse.redirect(loginUrl);
}
