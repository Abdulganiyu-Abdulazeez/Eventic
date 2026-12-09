import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createHostAccount } from "@/lib/store";

/**
 * Handles Supabase Auth email verification links and Google OAuth PKCE callbacks.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") || "/dashboard";
  const safeNext = next.startsWith("/") ? next : "/dashboard";

  if (code) {
    const supabase = await createClient();
    if (supabase) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error && data?.user?.email) {
        await createHostAccount({
          fullName:
            (data.user.user_metadata?.full_name as string) ||
            data.user.email.split("@")[0],
          email: data.user.email,
          phone: (data.user.user_metadata?.phone as string) || "—",
          notes: "Verified via email / OAuth callback",
        }).catch(() => {});
        return NextResponse.redirect(`${origin}${safeNext}`);
      }
    }
  }

  return NextResponse.redirect(`${origin}/login?error=verification_failed`);
}
