"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Check } from "lucide-react";
import {
  formatNgn,
  getPricingPlans,
  type EventType,
  type PlanTier,
  type PlatformSettings,
} from "@/lib/types";
import { deriveEventPalette } from "@/lib/theme-engine";
import { TwoColorPicker } from "@/components/TwoColorPicker";
import { PaystackCheckoutModal } from "@/components/PaystackCheckoutModal";

function CheckoutForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialPlan = (searchParams.get("plan") as PlanTier) || "royal";

  const [settings, setSettings] = useState<PlatformSettings | undefined>(undefined);
  const [planTier, setPlanTier] = useState<PlanTier>(
    ["celebration", "royal", "grand"].includes(initialPlan) ? initialPlan : "royal"
  );
  const [eventType, setEventType] = useState<EventType>("wedding");
  const [title, setTitle] = useState("");
  const [celebrantNames, setCelebrantNames] = useState("");
  const [hashtag, setHashtag] = useState("");
  const [hostEmail, setHostEmail] = useState("");
  const [hostPhone, setHostPhone] = useState("");
  const [eventDate, setEventDate] = useState("2027-04-17T11:00");
  const [city, setCity] = useState("Lagos");
  const [venueName, setVenueName] = useState("");
  const [venueAddress, setVenueAddress] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#AF390A");
  const [secondaryColor, setSecondaryColor] = useState("#C8A044");
  const [error, setError] = useState<string | null>(null);
  const [payOpen, setPayOpen] = useState(false);
  const [verifyingCallback, setVerifyingCallback] = useState(false);

  // Finalize event creation when returning from live/test Paystack redirect
  useEffect(() => {
    const ref = searchParams.get("reference") || searchParams.get("trxref");
    if (!ref) return;

    const storedRaw = sessionStorage.getItem(`eventic_pending_checkout_${ref}`);
    if (!storedRaw) return;

    let cancelled = false;
    setVerifyingCallback(true);
    (async () => {
      try {
        const verifyRes = await fetch("/api/paystack/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reference: ref }),
        });
        const verifyData = await verifyRes.json();
        if (!verifyRes.ok || !verifyData.verified) {
          throw new Error("Payment was not completed. Please try again.");
        }

        const payload = JSON.parse(storedRaw);
        const res = await fetch("/api/events", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...payload, paystackReference: ref }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not create your event.");

        sessionStorage.removeItem(`eventic_pending_checkout_${ref}`);
        if (!cancelled) {
          router.replace(`/dashboard/${data.bundle.event.slug}?welcome=1`);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Payment verification failed.");
          setVerifyingCallback(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [searchParams, router]);

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.settings) {
          setSettings(data.settings);
          setPrimaryColor(data.settings.defaultPrimaryColor || "#AF390A");
          setSecondaryColor(data.settings.defaultSecondaryColor || "#C8A044");
        }
      })
      .catch(() => {});

    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.user?.email) {
          setHostEmail((prev) => prev || data.user.email);
        }
      })
      .catch(() => {});
  }, []);

  const plans = useMemo(() => getPricingPlans(settings), [settings]);
  const selectedPlan = plans.find((p) => p.id === planTier) ?? plans[1];
  const palette = useMemo(
    () => deriveEventPalette(primaryColor, secondaryColor),
    [primaryColor, secondaryColor]
  );

  function handleContinueToPay(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!title.trim() || !celebrantNames.trim() || !venueName.trim() || !city.trim()) {
      setError("Fill in event title, celebrant names, city, and venue.");
      return;
    }
    if (settings?.maintenanceMode) {
      setError("New event signups are temporarily paused for maintenance.");
      return;
    }
    setPayOpen(true);
  }

  async function handlePaymentComplete(reference: string) {
    const res = await fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        celebrantNames,
        eventType,
        hashtag,
        hostEmail,
        hostPhone,
        eventDate: new Date(eventDate).toISOString(),
        city,
        venueName,
        venueAddress: venueAddress || venueName,
        primaryColor,
        secondaryColor,
        planTier,
        paystackReference: reference,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Could not create your event.");
    }

    router.push(`/dashboard/${data.bundle.event.slug}?welcome=1`);
  }

  return (
    <div
      className="min-h-screen px-4 py-10 transition-colors"
      style={{ backgroundColor: palette.bg, color: palette.ink }}
    >
      <div className="mx-auto max-w-5xl">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold hover:underline"
            style={{ color: palette.muted }}
          >
            <ArrowLeft className="h-4 w-4" />
            Back to {settings?.platformName || "Eventic"}
          </Link>
          <span
            className="rounded-full bg-white px-4 py-1.5 text-xs font-bold shadow-xs"
            style={{ color: palette.accent }}
          >
            Event Setup
          </span>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleContinueToPay}
            className="space-y-6 rounded-[2rem] border bg-white p-6 shadow-xs sm:p-8 lg:col-span-7"
            style={{ borderColor: palette.border }}
          >
            <div>
              <p
                className="text-xs font-bold uppercase tracking-widest"
                style={{ color: palette.accent }}
              >
                Step 1 · Event Details &amp; Colours
              </p>
              <h1 className="mt-1 font-display text-3xl font-semibold">
                Set up your event website
              </h1>
              <p className="mt-1 text-sm" style={{ color: palette.muted }}>
                You can edit every detail, upload wishlist items, and add Aso Ebi packages from
                your dashboard right after payment.
              </p>
            </div>

            <div>
              <label
                className="block text-xs font-bold uppercase tracking-wider"
                style={{ color: palette.muted }}
              >
                Event Type
              </label>
              <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
                {(
                  [
                    ["wedding", "Wedding"],
                    ["birthday", "Birthday"],
                    ["graduation", "Grad"],
                    ["anniversary", "Anniv."],
                    ["naming", "Naming"],
                    ["other", "Party"],
                  ] as [EventType, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setEventType(key)}
                    className="rounded-xl border px-3 py-2 text-xs font-bold transition"
                    style={
                      eventType === key
                        ? {
                            backgroundColor: palette.accent,
                            borderColor: palette.accent,
                            color: palette.accentOnText,
                          }
                        : { borderColor: palette.border }
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold">Event Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Chidi & Sade 2027"
                  className="mt-1.5 w-full rounded-xl border px-4 py-2.5 text-sm outline-none"
                  style={{ borderColor: palette.border }}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold">
                  Celebrant / Couple Name(s) *
                </label>
                <input
                  type="text"
                  required
                  value={celebrantNames}
                  onChange={(e) => setCelebrantNames(e.target.value)}
                  placeholder="Chidi & Sade"
                  className="mt-1.5 w-full rounded-xl border px-4 py-2.5 text-sm outline-none"
                  style={{ borderColor: palette.border }}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold">Hashtag</label>
                <input
                  type="text"
                  value={hashtag}
                  onChange={(e) => setHashtag(e.target.value)}
                  placeholder="#CHISADE27"
                  className="mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
                  style={{ borderColor: palette.border }}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold">Host Email *</label>
                <input
                  type="email"
                  required
                  value={hostEmail}
                  onChange={(e) => setHostEmail(e.target.value)}
                  placeholder="host@example.com"
                  className="mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
                  style={{ borderColor: palette.border }}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold">WhatsApp / Phone *</label>
                <input
                  type="tel"
                  required
                  value={hostPhone}
                  onChange={(e) => setHostPhone(e.target.value)}
                  placeholder="0803 123 4567"
                  className="mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
                  style={{ borderColor: palette.border }}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold">
                  Event Date &amp; Start Time *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border px-4 py-2.5 text-sm outline-none"
                  style={{ borderColor: palette.border }}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold">City *</label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Lagos, Abuja, Ilorin"
                  className="mt-1.5 w-full rounded-xl border px-4 py-2.5 text-sm outline-none"
                  style={{ borderColor: palette.border }}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold">Venue Name *</label>
                <input
                  type="text"
                  required
                  value={venueName}
                  onChange={(e) => setVenueName(e.target.value)}
                  placeholder="Landmark Event Centre"
                  className="mt-1.5 w-full rounded-xl border px-4 py-2.5 text-sm outline-none"
                  style={{ borderColor: palette.border }}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold">Street Address</label>
                <input
                  type="text"
                  value={venueAddress}
                  onChange={(e) => setVenueAddress(e.target.value)}
                  placeholder="Water Corporation Dr, Victoria Island"
                  className="mt-1.5 w-full rounded-xl border px-4 py-2.5 text-sm outline-none"
                  style={{ borderColor: palette.border }}
                />
              </div>
            </div>

            {/* 2-Colour Picker */}
            <div>
              <label
                className="block text-xs font-bold uppercase tracking-wider"
                style={{ color: palette.muted }}
              >
                Your Two Event Colours
              </label>
              <p className="mt-0.5 text-xs" style={{ color: palette.muted }}>
                We derive a balanced theme across your public site and dashboard from these two
                colours.
              </p>
              <div className="mt-3">
                <TwoColorPicker
                  primaryColor={primaryColor}
                  secondaryColor={secondaryColor}
                  eventType={eventType}
                  onChange={(p, s) => {
                    setPrimaryColor(p);
                    setSecondaryColor(s);
                  }}
                />
              </div>
            </div>

            {error && (
              <p className="rounded-xl bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="w-full rounded-full px-6 py-4 text-sm font-bold shadow-md transition hover:opacity-95"
              style={{
                backgroundColor: palette.accent,
                color: palette.accentOnText,
              }}
            >
              Pay {formatNgn(selectedPlan.priceNgn)} &amp; Create Site
            </button>
          </form>

          {/* Plan Selector */}
          <div className="space-y-4 lg:col-span-5">
            <div
              className="rounded-[2rem] border p-6 text-white sm:p-7"
              style={{
                backgroundColor: palette.curtainBg,
                borderColor: palette.border,
              }}
            >
              <p
                className="text-xs font-bold uppercase tracking-widest"
                style={{ color: palette.secondary }}
              >
                Step 2 · Package
              </p>
              <div className="mt-4 space-y-3">
                {plans.map((plan) => {
                  const active = plan.id === planTier;
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => setPlanTier(plan.id)}
                      className="flex w-full items-start justify-between rounded-2xl border p-4 text-left transition"
                      style={{
                        borderColor: active
                          ? palette.secondary
                          : "rgba(255,255,255,0.12)",
                        backgroundColor: active
                          ? "rgba(255,255,255,0.1)"
                          : "transparent",
                      }}
                    >
                      <div>
                        <p className="font-display text-lg font-semibold">{plan.name}</p>
                        <p className="mt-0.5 text-xs text-white/65">{plan.summary}</p>
                      </div>
                      <span
                        className="shrink-0 font-display text-lg font-bold"
                        style={{ color: palette.secondary }}
                      >
                        {formatNgn(plan.priceNgn)}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-6 border-t border-white/15 pt-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-white/60">
                  Included in {selectedPlan.name}
                </p>
                <ul className="mt-3 space-y-2.5 text-xs text-white/85">
                  {selectedPlan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check
                        className="mt-0.5 h-3.5 w-3.5 shrink-0"
                        style={{ color: palette.secondary }}
                      />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>

      <PaystackCheckoutModal
        open={payOpen}
        title={`${settings?.platformName || "Eventic"} ${selectedPlan.name} Plan`}
        subtitle={`${title || "New Event"} · One-time payment`}
        email={hostEmail}
        amountNgn={selectedPlan.priceNgn}
        prefix="EVT_PLAN"
        metadata={{ planTier, eventTitle: title }}
        onBeforeRedirect={(ref) => {
          sessionStorage.setItem(
            `eventic_pending_checkout_${ref}`,
            JSON.stringify({
              title,
              celebrantNames,
              eventType,
              hashtag,
              hostEmail,
              hostPhone,
              eventDate: new Date(eventDate).toISOString(),
              city,
              venueName,
              venueAddress: venueAddress || venueName,
              primaryColor,
              secondaryColor,
              planTier,
            })
          );
        }}
        onClose={() => setPayOpen(false)}
        onSuccess={handlePaymentComplete}
      />

      {verifyingCallback && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="rounded-3xl bg-white px-8 py-6 text-center shadow-2xl">
            <p className="font-display text-xl font-semibold">
              Confirming payment &amp; building your event site...
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              Please wait a moment.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F6F1E7] text-sm">
          Loading checkout...
        </div>
      }
    >
      <CheckoutForm />
    </Suspense>
  );
}
