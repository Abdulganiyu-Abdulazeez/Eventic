"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, Lock, Mail } from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/dashboard";
  const safeNext = nextPath.startsWith("/") ? nextPath : "/dashboard";
  const initialMode = searchParams.get("mode") === "signup" ? "signup" : "signin";

  const supabaseReady = isSupabaseConfigured();

  const [mode, setMode] = useState<"signin" | "signup" | "verify" | "google_local">(
    initialMode
  );
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [verifyCode, setVerifyCode] = useState("");
  const [devCodeHint, setDevCodeHint] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleGoogleAuth() {
    setError(null);
    if (supabaseReady) {
      const supabase = createClient();
      if (!supabase) return;
      setLoading(true);
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(
            safeNext
          )}`,
        },
      });
      if (oauthErr) {
        setError(oauthErr.message);
        setLoading(false);
      }
      return;
    }

    // Local mode Google account dialog
    setMode("google_local");
  }

  async function handleLocalGoogleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, fullName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Google sign in failed.");
      router.push(safeNext);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign in failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);

    try {
      if (supabaseReady) {
        const supabase = createClient();
        if (!supabase) return;

        if (mode === "signup") {
          const { error: signUpError } = await supabase.auth.signUp({
            email,
            password,
            options: {
              data: { full_name: fullName, phone },
              emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(
                safeNext
              )}`,
            },
          });
          if (signUpError) throw signUpError;
          setMessage(
            "Verification link sent to your email. Click the link in your inbox to activate your account and continue."
          );
          return;
        }

        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError) throw signInError;
        router.push(safeNext);
        router.refresh();
        return;
      }

      // Local / Resend email-verification auth flow saved against DB
      if (mode === "signup") {
        const res = await fetch("/api/auth/signup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fullName, email, phone, password }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not create account.");

        setDevCodeHint(data.devVerificationCode || null);
        setMode("verify");
        setMessage(`Enter the 6-digit verification code for ${email} below.`);
        return;
      }

      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (res.status === 403 && data.requiresVerification) {
        setDevCodeHint(data.devVerificationCode || null);
        setMode("verify");
        setMessage("Your email isn't verified yet. Enter your 6-digit verification code.");
        return;
      }
      if (!res.ok) throw new Error(data.error || "Sign in failed.");

      router.push(data.user?.role === "admin" && safeNext === "/dashboard" ? "/admin" : safeNext);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyCode(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code: verifyCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Verification failed.");
      router.push(safeNext);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F1E7] px-4 py-12 text-[#22130C]">
      <div className="mb-6 flex w-full max-w-md items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B4A38] hover:text-[#22130C]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Eventic
        </Link>
        <Link href="/" className="font-display text-lg font-bold">
          Eventic
        </Link>
      </div>

      <div className="w-full max-w-md rounded-[2rem] border border-black/10 bg-white p-8 shadow-xs">
        {mode === "verify" ? (
          <form onSubmit={handleVerifyCode} className="space-y-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#AF390A]/10 text-[#AF390A]">
              <Mail className="h-5 w-5" />
            </div>
            <h1 className="font-display text-3xl font-semibold">Verify your email</h1>
            <p className="text-sm text-[#6B4A38]">
              {message || `Enter the 6-digit code sent to ${email}.`}
            </p>

            {devCodeHint && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
                <p className="font-bold">Local Verification Code</p>
                <p className="mt-1">
                  Your verification code is{" "}
                  <strong className="font-mono text-sm tracking-widest">
                    {devCodeHint}
                  </strong>
                  . When Supabase Auth is connected, real email verification links are sent
                  automatically with no custom domain needed.
                </p>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold">6-Digit Code</label>
              <input
                required
                inputMode="numeric"
                maxLength={6}
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value)}
                placeholder="123456"
                className="mt-1.5 w-full rounded-xl border border-black/15 px-4 py-3 text-center font-mono text-lg font-bold tracking-[0.35em] outline-none focus:border-[#AF390A]"
              />
            </div>

            {error && (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#AF390A] px-6 py-3.5 text-sm font-bold text-white hover:bg-[#7A2707] disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" />
              {loading ? "Verifying..." : "Verify & Continue"}
            </button>
          </form>
        ) : mode === "google_local" ? (
          <form onSubmit={handleLocalGoogleSubmit} className="space-y-4">
            <h1 className="font-display text-2xl font-semibold">Continue with Google</h1>
            <p className="text-xs text-[#6B4A38]">
              Enter your Google account details to register and save your profile to the database
              (when Supabase Google OAuth is configured in production, this redirects directly to
              Google).
            </p>
            <div>
              <label className="block text-xs font-semibold">Google Full Name</label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Tunde Adeyemi"
                className="mt-1 w-full rounded-xl border border-black/15 px-4 py-2.5 text-sm outline-none focus:border-[#AF390A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold">Google Email</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@gmail.com"
                className="mt-1 w-full rounded-xl border border-black/15 px-4 py-2.5 text-sm outline-none focus:border-[#AF390A]"
              />
            </div>
            {error && (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {error}
              </p>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMode("signin")}
                className="rounded-full border border-black/15 px-4 py-3 text-xs font-bold"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 rounded-full bg-[#22130C] px-6 py-3 text-xs font-bold text-white hover:bg-[#AF390A]"
              >
                {loading ? "Signing in..." : "Continue with Google"}
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#AF390A]">
              <Lock className="h-3.5 w-3.5" />
              Host Account
            </div>
            <h1 className="mt-2 font-display text-3xl font-semibold">
              {mode === "signin" ? "Sign in to your account" : "Create your host account"}
            </h1>
            <p className="mt-1 text-sm text-[#6B4A38]">
              {mode === "signin"
                ? "Access your event website, guest list, gifts, and automatic bank payouts."
                : "Create an account to launch your event site. Guests never need an account to RSVP or send gifts."}
            </p>

            {/* Google OAuth Button */}
            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleAuth}
              className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-full border border-black/15 bg-white px-5 py-3 text-sm font-bold text-[#22130C] transition hover:bg-neutral-50"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.28a12 12 0 0 0 0 10.8l4-3.1Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.6l4 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"
                />
              </svg>
              Continue with Google
            </button>

            <div className="my-5 flex items-center gap-3 text-xs text-[#6B4A38]">
              <span className="h-px flex-1 bg-black/10" />
              <span>or with email</span>
              <span className="h-px flex-1 bg-black/10" />
            </div>

            <form onSubmit={handleEmailSubmit} className="space-y-4">
              {mode === "signup" && (
                <>
                  <div>
                    <label className="block text-xs font-semibold">Full Name</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Amara Okafor"
                      className="mt-1.5 w-full rounded-xl border border-black/15 px-4 py-2.5 text-sm outline-none focus:border-[#AF390A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold">WhatsApp / Phone</label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0803 123 4567"
                      className="mt-1.5 w-full rounded-xl border border-black/15 px-4 py-2.5 text-sm outline-none focus:border-[#AF390A]"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-semibold">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1.5 w-full rounded-xl border border-black/15 px-4 py-2.5 text-sm outline-none focus:border-[#AF390A]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="mt-1.5 w-full rounded-xl border border-black/15 px-4 py-2.5 text-sm outline-none focus:border-[#AF390A]"
                />
              </div>

              {error && (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {error}
                </p>
              )}
              {message && (
                <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
                  {message}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-full bg-[#AF390A] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#7A2707] disabled:opacity-60"
              >
                {loading
                  ? "Please wait..."
                  : mode === "signin"
                  ? "Sign In"
                  : "Create Account & Verify Email"}
              </button>
            </form>

            <div className="mt-6 text-center text-xs text-[#6B4A38]">
              {mode === "signin" ? (
                <>
                  Don&apos;t have an account yet?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setMode("signup");
                      setError(null);
                    }}
                    className="font-bold text-[#AF390A] hover:underline"
                  >
                    Create one
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setMode("signin");
                      setError(null);
                    }}
                    className="font-bold text-[#AF390A] hover:underline"
                  >
                    Sign in
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F6F1E7] text-sm">
          Loading...
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
