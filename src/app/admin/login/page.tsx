"use client";

import { deriveEventPalette, paletteVars } from "@/lib/theme-engine";
import "@/components/dashboard/dashboard.css";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, KeyRound, Shield } from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

const AUTH_VARS = paletteVars(deriveEventPalette("#AF390A", "#C8A044")) as React.CSSProperties;

type AdminAuthMode = "signin" | "forgot_email" | "forgot_reset" | "set_new_password";

function DarkPasswordInput({
  value,
  onChange,
  placeholder,
  autoComplete,
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  autoComplete?: string;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative mt-1.5">
      <input
        type={visible ? "text" : "password"}
        required
        minLength={6}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-2.5 pr-11 text-sm text-white outline-none focus:border-white"
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-white/60 transition hover:bg-white/10 hover:text-white"
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function AdminLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabaseReady = isSupabaseConfigured();

  const modeParam = searchParams.get("mode");
  const initialMode: AdminAuthMode =
    modeParam === "forgot"
      ? "forgot_email"
      : modeParam === "set_new_password"
      ? "set_new_password"
      : "signin";

  const [mode, setMode] = useState<AdminAuthMode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetOtp, setResetOtp] = useState("");
  const [devResetOtp, setDevResetOtp] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function getAuthOrigin(): string {
    if (typeof window !== "undefined") return window.location.origin;
    return process.env.NEXT_PUBLIC_APP_URL || "https://useeventic.vercel.app";
  }

  async function verifyAdminAccessAndEnter() {
    const meRes = await fetch("/api/auth/me", { cache: "no-store" });
    const meData = await meRes.json();
    if (!meRes.ok || meData.user?.role !== "admin") {
      if (supabaseReady) {
        const sb = createClient();
        await sb?.auth.signOut();
      } else {
        await fetch("/api/auth/logout", { method: "POST" });
      }
      throw new Error(
        "Access denied: this account does not have administrator privileges."
      );
    }
    router.push("/admin");
    router.refresh();
  }

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      if (supabaseReady) {
        const supabase = createClient();
        if (!supabase) return;
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;

        // Sync pre-authorized admin role if applicable, then refresh JWT claims
        await supabase.rpc("sync_verified_host_account", {
          p_full_name: null,
          p_phone: null,
        });
        await supabase.auth.refreshSession();

        await verifyAdminAccessAndEnter();
        return;
      }

      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          requireAdmin: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Admin sign in failed.");

      router.push("/admin");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Admin sign in failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSendResetOtp(e?: React.FormEvent) {
    e?.preventDefault();
    if (!email.trim()) {
      setError("Enter your admin email first.");
      return;
    }
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      if (supabaseReady) {
        const supabase = createClient();
        if (!supabase) return;
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
          email.trim(),
          {
            redirectTo: `${getAuthOrigin()}/auth/callback?next=/admin/login?mode=set_new_password`,
          }
        );
        if (resetErr) throw resetErr;
        setResetOtp("");
        setPassword("");
        setConfirmPassword("");
        setMode("forgot_reset");
        setMessage(
          `We sent a 6-digit password reset OTP to ${email.trim()}. Enter it with your new password below.`
        );
        return;
      }

      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not send reset OTP.");

      setDevResetOtp(data.devResetOtp || null);
      setResetOtp("");
      setPassword("");
      setConfirmPassword("");
      setMode("forgot_reset");
      setMessage(`Enter the 6-digit OTP sent to ${email.trim()} and set a new password.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send password reset OTP.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtpAndResetPassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (password.length < 6) {
      setError("New password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("New passwords do not match. Click the eye icon to check both fields.");
      return;
    }

    setLoading(true);
    try {
      if (supabaseReady) {
        const supabase = createClient();
        if (!supabase) return;

        if (mode === "forgot_reset") {
          const { error: verifyErr } = await supabase.auth.verifyOtp({
            email: email.trim(),
            token: resetOtp.trim(),
            type: "recovery",
          });
          if (verifyErr) {
            throw new Error(
              verifyErr.message || "Invalid or expired OTP code. Please try again."
            );
          }
        }

        const { error: updateErr } = await supabase.auth.updateUser({ password });
        if (updateErr) throw updateErr;

        await supabase.rpc("sync_verified_host_account", {
          p_full_name: null,
          p_phone: null,
        });
        await supabase.auth.refreshSession();

        await verifyAdminAccessAndEnter();
        return;
      }

      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          code: resetOtp.trim(),
          newPassword: password,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not update password.");

      setPassword("");
      setConfirmPassword("");
      setResetOtp("");
      setDevResetOtp(null);
      setMode("signin");
      setMessage("Admin password updated! Sign in with your new password below.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Password update failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="ui-deep flex min-h-dvh items-center justify-center px-4 py-12" style={AUTH_VARS}>
      <div className="w-full max-w-sm dk-card p-8">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--ui-accent)] text-[var(--ui-on-accent)]">
          {mode === "signin" ? (
            <Shield className="h-5 w-5" />
          ) : (
            <KeyRound className="h-5 w-5" />
          )}
        </div>

        {mode === "forgot_email" ? (
          <form onSubmit={handleSendResetOtp} className="mt-4 space-y-4">
            <h1 className="font-display text-2xl font-semibold">Reset Admin Password</h1>
            <p className="text-xs text-white/60">
              Enter your administrator email and we will send a 6-digit OTP to verify and
              reset your password.
            </p>

            <div>
              <label className="block text-xs font-semibold text-white/80">
                Admin Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@eventic.ng"
                className="mt-1.5 w-full rounded-xl border border-white/15 bg-black/30 px-4 py-2.5 text-sm text-white outline-none focus:border-white"
              />
            </div>

            {error && (
              <p className="rounded-xl bg-red-500/15 px-3 py-2 text-xs text-red-300">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-[var(--ui-accent)] px-6 py-3 text-sm font-bold text-[var(--ui-on-accent)] mk-press hover:opacity-90 disabled:opacity-60"
            >
              {loading ? "Sending OTP..." : "Send Reset OTP"}
            </button>

            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setError(null);
                setMessage(null);
              }}
              className="w-full text-center text-xs font-semibold text-white/60 hover:text-white"
            >
              Back to Admin Sign In
            </button>
          </form>
        ) : mode === "forgot_reset" || mode === "set_new_password" ? (
          <form onSubmit={handleVerifyOtpAndResetPassword} className="mt-4 space-y-4">
            <h1 className="font-display text-2xl font-semibold">Create New Password</h1>
            <p className="text-xs text-white/60">
              {message ||
                (mode === "forgot_reset"
                  ? `Enter the 6-digit OTP sent to ${email} and choose your new password.`
                  : "Enter and confirm your new administrator password.")}
            </p>

            {devResetOtp && mode === "forgot_reset" && (
              <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                Local Dev Reset OTP:{" "}
                <strong className="font-mono text-sm tracking-widest">
                  {devResetOtp}
                </strong>
              </div>
            )}

            {mode === "forgot_reset" && (
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-white/80">
                    6-Digit OTP Code
                  </label>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleSendResetOtp()}
                    className="text-xs font-bold text-amber-300 hover:underline"
                  >
                    Resend OTP
                  </button>
                </div>
                <input
                  required
                  inputMode="numeric"
                  maxLength={8}
                  value={resetOtp}
                  onChange={(e) => setResetOtp(e.target.value)}
                  placeholder="123456"
                  className="mt-1.5 w-full rounded-xl border border-white/15 bg-black/30 px-4 py-2.5 text-center font-mono text-lg font-bold tracking-[0.3em] text-white outline-none focus:border-white"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-white/80">
                New Password
              </label>
              <DarkPasswordInput
                value={password}
                onChange={setPassword}
                placeholder="At least 6 characters"
                autoComplete="new-password"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-white/80">
                Confirm New Password
              </label>
              <DarkPasswordInput
                value={confirmPassword}
                onChange={setConfirmPassword}
                placeholder="Re-enter your new password"
                autoComplete="new-password"
              />
            </div>

            {error && (
              <p className="rounded-xl bg-red-500/15 px-3 py-2 text-xs text-red-300">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-[var(--ui-accent)] px-6 py-3 text-sm font-bold text-[var(--ui-on-accent)] mk-press hover:opacity-90 disabled:opacity-60"
            >
              {loading
                ? "Updating Password..."
                : mode === "forgot_reset"
                ? "Verify OTP & Update Password"
                : "Update Password"}
            </button>

            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setError(null);
                setMessage(null);
              }}
              className="w-full text-center text-xs font-semibold text-white/60 hover:text-white"
            >
              Back to Admin Sign In
            </button>
          </form>
        ) : (
          <>
            <h1 className="mt-4 font-display text-2xl font-semibold">
              Eventic Operations
            </h1>
            <p className="mt-1 text-xs text-white/60">
              Authorized administrator sign-in required.
            </p>

            <form onSubmit={handleSignIn} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-white/80">
                  Admin Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="abdulganiyuabdulazeez20@gmail.com"
                  className="mt-1.5 w-full rounded-xl border border-white/15 bg-black/30 px-4 py-2.5 text-sm text-white outline-none focus:border-white"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-white/80">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("forgot_email");
                      setError(null);
                      setMessage(null);
                    }}
                    className="text-xs font-semibold text-amber-300 hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <DarkPasswordInput
                  value={password}
                  onChange={setPassword}
                  placeholder="••••••••"
                  autoComplete="current-password"
                />
              </div>

              {error && (
                <p className="rounded-xl bg-red-500/15 px-3 py-2 text-xs text-red-300">
                  {error}
                </p>
              )}
              {message && (
                <p className="rounded-xl bg-emerald-500/15 px-3 py-2 text-xs text-emerald-300">
                  {message}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-full bg-[var(--ui-accent)] px-6 py-3 text-sm font-bold text-[var(--ui-on-accent)] mk-press hover:opacity-90 disabled:opacity-60"
              >
                {loading ? "Verifying Admin..." : "Sign In"}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="ui-deep flex min-h-dvh items-center justify-center text-sm" style={AUTH_VARS}>
          Loading...
        </div>
      }
    >
      <AdminLoginContent />
    </Suspense>
  );
}
