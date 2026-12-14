import { cookies } from "next/headers";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/session";
import type { EventRecord, SessionUser } from "@/lib/types";

export interface AuthCheckResult {
  allowed: boolean;
  session?: SessionUser;
  reason?: string;
}

/**
 * Resolves the verified signed-in user across both Supabase Auth (production)
 * and signed HTTP-only session cookies (local dev mode).
 */
export async function getCurrentSession(): Promise<SessionUser | null> {
  if (isSupabaseServerConfigured()) {
    const supabase = await createClient();
    if (supabase) {
      const { data, error } = await supabase.auth.getClaims();
      const claims = data?.claims as
        | {
            sub?: string;
            email?: string;
            user_metadata?: { full_name?: string };
            app_metadata?: { role?: string; provider?: string };
            email_confirmed_at?: string;
          }
        | undefined;

      if (!error && claims?.sub && claims.email) {
        return {
          userId: claims.sub,
          email: claims.email,
          fullName: claims.user_metadata?.full_name || claims.email.split("@")[0],
          role: claims.app_metadata?.role === "admin" ? "admin" : "host",
          emailVerified: true,
          authProvider:
            claims.app_metadata?.provider === "google" ? "google" : "email",
        };
      }
    }
    // Supabase Auth is authoritative: never accept legacy local session cookies here.
    return null;
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function requireHostApi(): Promise<AuthCheckResult> {
  const session = await getCurrentSession();
  if (!session) {
    return { allowed: false, reason: "Sign in required to manage events." };
  }
  if (!session.emailVerified) {
    return { allowed: false, reason: "Verify your email address to continue." };
  }
  return { allowed: true, session };
}

export async function requireAdminApi(): Promise<AuthCheckResult> {
  const session = await getCurrentSession();
  if (!session) {
    return { allowed: false, reason: "Admin sign in required." };
  }
  if (session.role !== "admin") {
    return { allowed: false, session, reason: "Admin access only." };
  }
  return { allowed: true, session };
}

export function isEventOwner(
  session: SessionUser | null,
  event: EventRecord
): boolean {
  if (!session) return false;
  if (session.role === "admin") return true;
  if (event.isDemo) return false;
  return event.hostId === session.userId;
}

export function canManageEvent(
  session: SessionUser | null,
  event: EventRecord
): boolean {
  if (!session) return false;
  if (session.role === "admin") return true;
  if (event.isDemo) return false;
  if (event.hostId === session.userId) return true;

  // Multi-coordinator access is unlocked on Grand tier only
  if (event.planTier === "grand" && Array.isArray(event.coordinatorEmails)) {
    const email = session.email.trim().toLowerCase();
    return event.coordinatorEmails.some((e) => e.trim().toLowerCase() === email);
  }
  return false;
}
