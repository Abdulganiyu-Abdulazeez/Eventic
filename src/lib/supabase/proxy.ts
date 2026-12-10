import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/session";
import type { SessionUser } from "@/lib/types";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });
  const pathname = request.nextUrl.pathname;

  // Never gate public event guest pages or auth endpoints
  if (
    pathname.startsWith("/e/") ||
    pathname.startsWith("/auth/") ||
    pathname.startsWith("/api/")
  ) {
    return supabaseResponse;
  }

  let session: SessionUser | null = null;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (url && key) {
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    });

    const { data } = await supabase.auth.getClaims();
    const claims = data?.claims as
      | {
          sub?: string;
          email?: string;
          user_metadata?: { full_name?: string };
          app_metadata?: { role?: string; provider?: string };
        }
      | undefined;

    if (claims?.sub && claims.email) {
      session = {
        userId: claims.sub,
        email: claims.email,
        fullName: claims.user_metadata?.full_name || claims.email,
        role: claims.app_metadata?.role === "admin" ? "admin" : "host",
        emailVerified: true,
        authProvider:
          claims.app_metadata?.provider === "google" ? "google" : "email",
      };
    }
  } else {
    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    session = verifySessionToken(token);
  }

  // Gate /admin (except /admin/login) strictly to Admin role
  if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
    if (!session) {
      const adminLoginUrl = request.nextUrl.clone();
      adminLoginUrl.pathname = "/admin/login";
      return NextResponse.redirect(adminLoginUrl);
    }
    if (session.role !== "admin") {
      const dashUrl = request.nextUrl.clone();
      dashUrl.pathname = "/dashboard";
      return NextResponse.redirect(dashUrl);
    }
  }

  // Gate /dashboard and /checkout to authenticated & verified accounts
  if (
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/checkout")
  ) {
    if (!session) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      const nextTarget = `${pathname}${request.nextUrl.search}`;
      loginUrl.searchParams.set("next", nextTarget);
      if (
        pathname.startsWith("/checkout") ||
        request.nextUrl.searchParams.get("setup") === "1"
      ) {
        loginUrl.searchParams.set("mode", "signup");
      }
      return NextResponse.redirect(loginUrl);
    }
  }

  return supabaseResponse;
}
