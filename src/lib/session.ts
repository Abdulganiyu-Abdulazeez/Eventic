import crypto from "node:crypto";
import type { SessionUser } from "@/lib/types";

export const SESSION_COOKIE_NAME = "eventic_session";

const DEV_ONLY_SESSION_SECRET = "eventic-local-dev-session-secret-change-in-prod";

/**
 * Secret used to sign local-mode session cookies. Never reuses the Paystack key,
 * and never falls back to a hardcoded string in production.
 */
function getSessionSecret(): string | null {
  const configured =
    process.env.SESSION_SECRET?.trim() || process.env.SUPABASE_SECRET_KEY?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV === "production") return null;
  return DEV_ONLY_SESSION_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function generateVerificationCode(): string {
  return String(crypto.randomInt(100000, 999999));
}

export function signSessionToken(user: SessionUser): string {
  const secret = getSessionSecret();
  if (!secret) {
    throw new Error("SESSION_SECRET is not configured.");
  }
  const payload = Buffer.from(
    JSON.stringify({
      ...user,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
    })
  ).toString("base64url");

  const sig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");

  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionUser | null {
  if (!token) return null;
  const secret = getSessionSecret();
  if (!secret) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");

  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as SessionUser & { exp?: number };
    if (parsed.exp && Date.now() > parsed.exp) return null;
    if (!parsed.userId || !parsed.email) return null;
    return {
      userId: parsed.userId,
      email: parsed.email,
      fullName: parsed.fullName,
      role: parsed.role === "admin" ? "admin" : "host",
      emailVerified: Boolean(parsed.emailVerified),
      authProvider: parsed.authProvider === "google" ? "google" : "email",
    };
  } catch {
    return null;
  }
}
