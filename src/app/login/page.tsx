"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { deriveEventPalette, paletteVars } from "@/lib/theme-engine";
import { ProgressButton } from "@/components/motion/kit";
import { Weave } from "@/components/event/ornaments";
import "@/components/event/event-templates.css";
import "@/components/dashboard/dashboard.css";
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
} from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { safeRelativePath } from "@/lib/security";

type AuthMode =
  | "signin"
  | "signup"
  | "check_email"
  | "google_local"
  | "forgot_email"
  | "forgot_reset"
  | "set_new_password";

function PasswordInput({
  value,
  onChange,
  placeholder,
  required = true,
  minLength = 6,
  autoComplete,
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  required?: boolean;
  minLength?: number;
  autoComplete?: string;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative mt-1.5">
      <input
        type={visible ? "text" : "password"}
        required={required}
        minLength={minLength}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-[var(--ui-line)] px-4 py-2.5 pr-11 text-sm outline-none focus:border-[var(--ui-accent)]"
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[var(--ui-muted)] mk-press hover:bg-white/10 hover:text-[var(--ui-ink)]"
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

const AUTH_VARS = paletteVars(deriveEventPalette("#AF390A", "#C8A044")) as React.CSSProperties;

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const safeNext = safeRelativePath(searchParams.get("next"), "/dashboard");
  const modeParam = searchParams.get("mode");
  const initialMode: AuthMode =
    modeParam === "signup"
      ? "signup"
      : modeParam === "forgot"
      ? "forgot_email"
      : modeParam === "set_new_password"
      ? "set_new_password"
      : "signin";
  const urlVerified = searchParams.get("verified") === "1";
  const urlError = searchParams.get("error") || searchParams.get("error_description");

  const supabaseReady = isSupabaseConfigured();

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetOtp, setResetOtp] = useState("");
  const [devResetOtp, setDevResetOtp] = useState<string | null>(null);
  const [localVerifyUrl, setLocalVerifyUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [message, setMessage] = useState<string | null>(
    urlVerified
      ? "Your host account is verified. Sign in below to open your Host Dashboard and set up your event."
      : null
  );
  const [error, setError] = useState<string | null>(urlError || null);

  useEffect(() => {
    if (urlError) {
      setError(
        urlError === "verification_failed"
          ? "Could not complete verification automatically. Sign in below or request a new verification link."
          : urlError
      );
    }
    if (urlVerified) {
      setMessage(
        "Your host account is verified. Sign in below to open your Host Dashboard and set up your event."
      );
    }
  }, [urlError, urlVerified]);

  function getAuthOrigin(): string {
    if (typeof window !== "undefined") {
      return window.location.origin;
    }
    return process.env.NEXT_PUBLIC_APP_URL || "https://useeventic.vercel.app";
  }

  async function handleGoogleAuth() {
    setError(null);
    setMessage(null);
    if (supabaseReady) {
      const supabase = createClient();
      if (!supabase) return;
      setLoading(true);
      try {
        const redirectTo = `${getAuthOrigin()}/auth/callback?next=${encodeURIComponent(
          safeNext
        )}`;
        const { data, error: oauthErr } = await supabase.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo,
            queryParams: {
              access_type: "offline",
              prompt: "select_account",
            },
          },
        });
        if (oauthErr) {
          if (
            oauthErr.message.toLowerCase().includes("provider is not enabled") ||
            oauthErr.message.toLowerCase().includes("unsupported provider")
          ) {
            setError(
              "Google Sign-In is not enabled in Supabase Auth yet. Enable Google under Supabase → Authentication → Providers, or sign up with email below."
            );
          } else {
            setError(oauthErr.message);
          }
          setLoading(false);
          return;
        }
        if (data?.url) {
          window.location.href = data.url;
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not start Google Sign-In.");
        setLoading(false);
      }
      return;
    }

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

    if (mode === "signup" && password !== confirmPassword) {
      setError("Passwords do not match. Click the eye icon to double-check both fields.");
      return;
    }

    setLoading(true);

    try {
      if (supabaseReady) {
        const supabase = createClient();
        if (!supabase) return;

        if (mode === "signup") {
          const emailRedirectTo = `${getAuthOrigin()}/auth/callback?next=${encodeURIComponent(
            safeNext
          )}`;
          const { data, error: signUpError } = await supabase.auth.signUp({
            email,
            password,
            options: {
              data: {
                full_name: fullName.trim(),
                phone: phone.trim(),
                account_type: "host",
              },
              emailRedirectTo,
            },
          });
          if (signUpError) throw signUpError;

          if (data.session) {
            await supabase.rpc("sync_verified_host_account", {
              p_full_name: fullName.trim(),
              p_phone: phone.trim(),
            });
            router.push(safeNext);
            router.refresh();
            return;
          }

          setMode("check_email");
          setMessage(
            `We sent a host verification link to ${email}. Click that link in your email to verify your host account and open your dashboard.`
          );
          return;
        }

        const { data: signInData, error: signInError } =
          await supabase.auth.signInWithPassword({
            email,
            password,
          });
        if (signInError) {
          if (signInError.message.toLowerCase().includes("email not confirmed")) {
            setMode("check_email");
            setMessage(
              `Your email (${email}) hasn't been verified yet. Click the verification link in your inbox or resend it below.`
            );
            return;
          }
          throw signInError;
        }

        if (signInData.user) {
          await supabase.rpc("sync_verified_host_account", {
            p_full_name: (signInData.user.user_metadata?.full_name as string) || null,
            p_phone: (signInData.user.user_metadata?.phone as string) || null,
          });
        }

        router.push(safeNext);
        router.refresh();
        return;
      }

      // Local dev mode (email verification link only for signup)
      if (mode === "signup") {
        const res = await fetch("/api/auth/signup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fullName, email, phone, password, next: safeNext }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not create host account.");

        setLocalVerifyUrl(data.verificationUrl || null);
        setMode("check_email");
        setMessage(
          `Your host verification link for ${email} is ready. Click it to verify your account and enter your Host Dashboard.`
        );
        return;
      }

      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, next: safeNext }),
      });
      const data = await res.json();
      if (res.status === 403 && data.requiresVerification) {
        setLocalVerifyUrl(data.verificationUrl || null);
        setMode("check_email");
        setMessage("Your host email isn't verified yet. Click the verification link below.");
        return;
      }
      if (!res.ok) throw new Error(data.error || "Sign in failed.");

      router.push(
        data.user?.role === "admin" && safeNext === "/dashboard" ? "/admin" : safeNext
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSendResetOtp(e?: React.FormEvent) {
    e?.preventDefault();
    if (!email.trim()) {
      setError("Enter your account email first.");
      return;
    }
    setError(null);
    setMessage(null);
    setLoading(true);

    try {
      if (supabaseReady) {
        const supabase = createClient();
        if (!supabase) return;
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
          email.trim(),
          {
            redirectTo: `${getAuthOrigin()}/auth/callback?next=/login?mode=set_new_password`,
          }
        );
        if (resetErr) throw resetErr;
        setResetOtp("");
        setPassword("");
        setConfirmPassword("");
        setMode("forgot_reset");
        setMessage(
          `We sent a password reset OTP to ${email.trim()}. Enter the OTP and your new password below.`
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
      setMessage(`Enter the 6-digit OTP sent to ${email.trim()} and choose a new password.`);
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
      setError("New passwords do not match. Use the eye icon to verify both fields.");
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
              verifyErr.message || "Invalid or expired OTP code. Please check and retry."
            );
          }
        }

        const { error: updateErr } = await supabase.auth.updateUser({
          password,
        });
        if (updateErr) throw updateErr;

        await supabase.rpc("sync_verified_host_account", {
          p_full_name: null,
          p_phone: null,
        });

        setPassword("");
        setConfirmPassword("");
        setResetOtp("");
        router.push("/dashboard");
        router.refresh();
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
      setMessage("Password updated! Sign in with your new password below.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update password.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResendLink() {
    if (!email) return;
    setResending(true);
    setError(null);
    try {
      if (supabaseReady) {
        const supabase = createClient();
        if (!supabase) return;
        const { error: resendErr } = await supabase.auth.resend({
          type: "signup",
          email,
          options: {
            emailRedirectTo: `${getAuthOrigin()}/auth/callback?next=${encodeURIComponent(
              safeNext
            )}`,
          },
        });
        if (resendErr) throw resendErr;
        setMessage(`A fresh verification link has been sent to ${email}.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resend link right now.");
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="ui-deep grid min-h-dvh lg:grid-cols-[1.05fr_1fr]" style={AUTH_VARS}>
      <aside className="relative hidden overflow-hidden lg:block">
        <Weave id="login" strips={8} className="absolute inset-0" />
        <p className="absolute bottom-10 left-10 right-10 bg-[var(--ui-deep)] p-8 font-display text-4xl leading-tight">
          One link for the seats, the gifts, the aso-ebi and the prayers.
        </p>
      </aside>
      <div className="flex flex-col items-center justify-center px-4 py-12">
      <div className="mb-6 flex w-full max-w-md items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--ui-muted)] hover:text-[var(--ui-ink)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Eventic
        </Link>
        <Link href="/" className="font-display text-lg font-bold">
          Eventic
        </Link>
      </div>

      <div className="w-full max-w-md dk-card p-7 sm:p-9">
        {mode === "check_email" ? (
          <div className="space-y-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--ui-accent)]/15 text-[var(--ui-accent)]">
              <Mail className="h-6 w-6" />
            </div>
            <h1 className="font-display text-3xl font-semibold">Check your email</h1>
            <p className="text-sm leading-relaxed text-[var(--ui-muted)]">
              {message ||
                `We sent a verification link to ${email}. Click the link in your email to verify your host account and open your dashboard.`}
            </p>

            {localVerifyUrl && (
              <div className="rounded-2xl border border-amber-300/40 bg-amber-400/15 p-4 text-[13px] text-amber-200">
                <p className="font-bold">Local Dev Verification Link</p>
                <p className="mt-1">
                  Click below to simulate clicking the email verification link on localhost:
                </p>
                <a
                  href={localVerifyUrl}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--ui-accent)] px-4 py-2 font-bold text-[var(--ui-on-accent)] hover:opacity-90"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Verify Host Account &amp; Open Dashboard
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}

            {error && (
              <p className="rounded-xl bg-red-400/15 px-3 py-2 text-[13px] font-medium text-red-200">
                {error}
              </p>
            )}

            <div className="flex flex-col gap-2.5 pt-2">
              {supabaseReady && (
                <button
                  type="button"
                  disabled={resending}
                  onClick={handleResendLink}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[var(--ui-line)] px-5 py-3 text-[13px] font-bold text-[var(--ui-ink)] hover:bg-white/10 disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${resending ? "animate-spin" : ""}`} />
                  {resending ? "Sending..." : "Resend Verification Link"}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMode("signin");
                  setError(null);
                }}
                className="w-full rounded-full bg-[var(--ui-ink)] px-5 py-3 text-[13px] font-bold text-[var(--ui-deep)] hover:opacity-90"
              >
                Already clicked the link? Sign In
              </button>
            </div>
          </div>
        ) : mode === "forgot_email" ? (
          <form onSubmit={handleSendResetOtp} className="space-y-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--ui-accent)]/15 text-[var(--ui-accent)]">
              <KeyRound className="h-6 w-6" />
            </div>
            <h1 className="font-display text-3xl font-semibold">Reset your password</h1>
            <p className="text-sm text-[var(--ui-muted)]">
              Enter the email linked to your host account and we will send a 6-digit OTP so you
              can set a new password.
            </p>

            <div>
              <label className="block text-[13px] font-semibold">Account Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5 w-full rounded-xl border border-[var(--ui-line)] px-4 py-2.5 text-sm outline-none focus:border-[var(--ui-accent)]"
              />
            </div>

            {error && (
              <p className="rounded-xl bg-red-400/15 px-3 py-2 text-[13px] font-medium text-red-200">
                {error}
              </p>
            )}

            <ProgressButton type="submit" busy={loading} failed={Boolean(error)} className="dk-btn w-full !min-h-[52px]">
              Send Reset OTP
            </ProgressButton>

            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setError(null);
                setMessage(null);
              }}
              className="w-full text-center text-[13px] font-semibold text-[var(--ui-muted)] hover:text-[var(--ui-ink)]"
            >
              Back to Sign In
            </button>
          </form>
        ) : mode === "forgot_reset" || mode === "set_new_password" ? (
          <form onSubmit={handleVerifyOtpAndResetPassword} className="space-y-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--ui-accent)]/15 text-[var(--ui-accent)]">
              <KeyRound className="h-6 w-6" />
            </div>
            <h1 className="font-display text-3xl font-semibold">Create new password</h1>
            <p className="text-sm text-[var(--ui-muted)]">
              {message ||
                (mode === "forgot_reset"
                  ? `Enter the 6-digit OTP sent to ${email} and choose your new password.`
                  : "Enter and confirm your new password below.")}
            </p>

            {devResetOtp && mode === "forgot_reset" && (
              <div className="rounded-2xl border border-amber-300/40 bg-amber-400/15 p-3.5 text-[13px] text-amber-200">
                <p className="font-bold">Local Dev Reset OTP</p>
                <p className="mt-1">
                  Your 6-digit reset OTP is{" "}
                  <strong className="font-mono text-sm tracking-widest">
                    {devResetOtp}
                  </strong>
                </p>
              </div>
            )}

            {mode === "forgot_reset" && (
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-[13px] font-semibold">6-Digit OTP Code</label>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleSendResetOtp()}
                    className="text-[13px] font-bold text-[var(--ui-accent)] hover:underline"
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
                  className="mt-1.5 w-full rounded-xl border border-[var(--ui-line)] px-4 py-3 text-center font-mono text-lg font-bold tracking-[0.3em] outline-none focus:border-[var(--ui-accent)]"
                />
              </div>
            )}

            <div>
              <label className="block text-[13px] font-semibold">New Password</label>
              <PasswordInput
                value={password}
                onChange={setPassword}
                placeholder="At least 6 characters"
                autoComplete="new-password"
              />
            </div>

            <div>
              <label className="block text-[13px] font-semibold">Confirm New Password</label>
              <PasswordInput
                value={confirmPassword}
                onChange={setConfirmPassword}
                placeholder="Re-enter your new password"
                autoComplete="new-password"
              />
            </div>

            {error && (
              <p className="rounded-xl bg-red-400/15 px-3 py-2 text-[13px] font-medium text-red-200">
                {error}
              </p>
            )}

            <ProgressButton type="submit" busy={loading} failed={Boolean(error)} className="dk-btn w-full !min-h-[52px]">
              {loading
                ? "Updating Password..."
                : mode === "forgot_reset"
                ? "Verify OTP & Update Password"
                : "Update Password"}
            </ProgressButton>

            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setError(null);
                setMessage(null);
              }}
              className="w-full text-center text-[13px] font-semibold text-[var(--ui-muted)] hover:text-[var(--ui-ink)]"
            >
              Back to Sign In
            </button>
          </form>
        ) : mode === "google_local" ? (
          <form onSubmit={handleLocalGoogleSubmit} className="space-y-4">
            <h1 className="font-display text-2xl font-semibold">Continue with Google</h1>
            <p className="text-[13px] text-[var(--ui-muted)]">
              Local dev Google sign-in. In live mode this redirects directly to Google.
            </p>
            <div>
              <label className="block text-[13px] font-semibold">Google Full Name</label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Tunde Adeyemi"
                className="mt-1 w-full rounded-xl border border-[var(--ui-line)] px-4 py-2.5 text-sm outline-none focus:border-[var(--ui-accent)]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-semibold">Google Email</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@gmail.com"
                className="mt-1 w-full rounded-xl border border-[var(--ui-line)] px-4 py-2.5 text-sm outline-none focus:border-[var(--ui-accent)]"
              />
            </div>
            {error && (
              <p className="rounded-xl bg-red-400/15 px-3 py-2 text-[13px] font-medium text-red-200">
                {error}
              </p>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMode("signin")}
                className="rounded-full border border-[var(--ui-line)] px-4 py-3 text-[13px] font-bold"
              >
                Back
              </button>
              <ProgressButton type="submit" busy={loading} failed={Boolean(error)} className="dk-btn w-full !min-h-[52px]">
                Continue with Google
              </ProgressButton>
            </div>
          </form>
        ) : (
          <>
            <div className="flex items-center gap-2 text-[13px] font-bold text-[var(--ui-accent)]">
              <Lock className="h-3.5 w-3.5" />
              Host Account
            </div>
            <h1 className="mt-2 font-display text-3xl font-semibold">
              {mode === "signin" ? "Sign in to Host Dashboard" : "Create your host account"}
            </h1>
            <p className="mt-1 text-sm text-[var(--ui-muted)]">
              {mode === "signin"
                ? "Sign in to set up your event, your guests, gifts and design."
                : "Create your verified host account. Guests never need an account to RSVP or send gifts."}
            </p>

            {/* Google OAuth Button */}
            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleAuth}
              className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-full border border-[var(--ui-line)] bg-[var(--ui-panel)] px-5 py-3 text-sm font-bold text-[var(--ui-ink)] mk-press hover:bg-[var(--ui-raised)] disabled:opacity-60"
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

            <div className="my-5 flex items-center gap-3 text-[13px] text-[var(--ui-muted)]">
              <span className="h-px flex-1 bg-white/10" />
              <span>or with email</span>
              <span className="h-px flex-1 bg-white/10" />
            </div>

            <form onSubmit={handleEmailSubmit} className="space-y-4">
              {mode === "signup" && (
                <>
                  <div>
                    <label className="block text-[13px] font-semibold">Full Name</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Amara Okafor"
                      className="mt-1.5 w-full rounded-xl border border-[var(--ui-line)] px-4 py-2.5 text-sm outline-none focus:border-[var(--ui-accent)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[13px] font-semibold">WhatsApp / Phone</label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0803 123 4567"
                      className="mt-1.5 w-full rounded-xl border border-[var(--ui-line)] px-4 py-2.5 text-sm outline-none focus:border-[var(--ui-accent)]"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-[13px] font-semibold">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1.5 w-full rounded-xl border border-[var(--ui-line)] px-4 py-2.5 text-sm outline-none focus:border-[var(--ui-accent)]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-[13px] font-semibold">Password</label>
                  {mode === "signin" && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode("forgot_email");
                        setError(null);
                        setMessage(null);
                      }}
                      className="text-[13px] font-semibold text-[var(--ui-accent)] hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <PasswordInput
                  value={password}
                  onChange={setPassword}
                  placeholder="At least 6 characters"
                  autoComplete={mode === "signin" ? "current-password" : "new-password"}
                />
              </div>

              {mode === "signup" && (
                <div>
                  <label className="block text-[13px] font-semibold">Confirm Password</label>
                  <PasswordInput
                    value={confirmPassword}
                    onChange={setConfirmPassword}
                    placeholder="Re-enter your password"
                    autoComplete="new-password"
                  />
                </div>
              )}

              {error && (
                <p className="rounded-xl bg-red-400/15 px-3 py-2 text-[13px] font-medium text-red-200">
                  {error}
                </p>
              )}
              {message && (
                <p className="rounded-xl bg-emerald-400/15 px-3 py-2 text-[13px] font-medium text-emerald-200">
                  {message}
                </p>
              )}

              <ProgressButton type="submit" busy={loading} failed={Boolean(error)} className="dk-btn w-full !min-h-[52px]">
                {loading
                  ? "Please wait..."
                  : mode === "signin"
                  ? "Sign In"
                  : "Create Host Account"}
              </ProgressButton>
            </form>

            <div className="mt-6 text-center text-[13px] text-[var(--ui-muted)]">
              {mode === "signin" ? (
                <>
                  Don&apos;t have a host account yet?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setMode("signup");
                      setError(null);
                      setMessage(null);
                    }}
                    className="font-bold text-[var(--ui-accent)] hover:underline"
                  >
                    Create one
                  </button>
                </>
              ) : (
                <>
                  Already have a host account?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setMode("signin");
                      setError(null);
                      setMessage(null);
                    }}
                    className="font-bold text-[var(--ui-accent)] hover:underline"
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
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="ui-deep flex min-h-dvh items-center justify-center text-sm" style={AUTH_VARS}>
          Loading...
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
