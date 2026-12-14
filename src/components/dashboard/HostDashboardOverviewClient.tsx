"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Menu,
  Plus,
  RefreshCw,
  Shirt,
  Tag,
  Users,
  Wallet,
  X,
} from "lucide-react";
import {
  formatNgn,
  getPricingPlans,
  type DiscountEvaluation,
  type EventType,
  type FullEventBundle,
  type PaymentTransactionRecord,
  type PlanTier,
  type PlatformSettings,
  type SessionUser,
} from "@/lib/types";
import { deriveEventPalette } from "@/lib/theme-engine";
import { buildAutoGoogleMapsDirectionsUrl } from "@/lib/maps";
import { TIER_LABELS } from "@/lib/plan-tiers";
import { startDirectCheckout } from "@/lib/checkout-client";
import { LogoutButton } from "@/components/LogoutButton";
import { TwoColorPicker } from "@/components/TwoColorPicker";

interface HostDashboardOverviewClientProps {
  session: SessionUser;
  initialBundles: FullEventBundle[];
  settings: PlatformSettings;
  initialPendingTransactions: PaymentTransactionRecord[];
  initialRecoveredSlugs: string[];
}

function previewHashtagSlug(hashtag: string, title: string): string {
  const cleanHash = hashtag
    .replace(/^#+/, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "")
    .replace(/^-+|-+$/g, "");
  if (cleanHash) return cleanHash;
  const cleanTitle = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleanTitle || "your-hashtag";
}

export function HostDashboardOverviewClient({
  session,
  initialBundles,
  settings,
  initialPendingTransactions,
  initialRecoveredSlugs,
}: HostDashboardOverviewClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const urlSetup = searchParams.get("setup") === "1";
  const urlPlan = searchParams.get("plan") as PlanTier | null;
  const urlRef = searchParams.get("reference") || searchParams.get("trxref");
  const urlVerified = searchParams.get("verified") === "1";

  const [bundles, setBundles] = useState<FullEventBundle[]>(initialBundles);
  const [pendingTxs, setPendingTxs] = useState<PaymentTransactionRecord[]>(
    initialPendingTransactions
  );
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Automatically open Primary Setup modal inside Host Dashboard when the host has 0 events (and no active payment verification)
  const [setupOpen, setSetupOpen] = useState<boolean>(
    () => (initialBundles.length === 0 && !urlRef) || urlSetup
  );

  // Payment verification / recovery state
  const [verifyingRef, setVerifyingRef] = useState<string | null>(urlRef);
  const [verifyBanner, setVerifyBanner] = useState<{
    tone: "info" | "success" | "warning";
    text: string;
    retryRef?: string;
  } | null>(() => {
    if (initialRecoveredSlugs.length > 0) {
      return {
        tone: "success",
        text: "We automatically recovered and confirmed your completed payment! Your event site is live below.",
      };
    }
    if (urlVerified && initialBundles.length === 0) {
      return {
        tone: "success",
        text: "Your host account is verified! Complete your primary event setup below to get your guest link.",
      };
    }
    return null;
  });
  const [reconciling, setReconciling] = useState(false);

  // Primary Event Setup Form inside Host Dashboard modal
  const [planTier, setPlanTier] = useState<PlanTier>(
    urlPlan && ["celebration", "royal", "grand"].includes(urlPlan) ? urlPlan : "royal"
  );
  const [eventType, setEventType] = useState<EventType>("wedding");
  const [weddingMusicStyle, setWeddingMusicStyle] = useState<
    "christian" | "muslim" | "general"
  >("general");
  const [title, setTitle] = useState("");
  const [titleManual, setTitleManual] = useState(false);
  const [celebrantNames, setCelebrantNames] = useState(session.fullName || "");
  const [hashtag, setHashtag] = useState("");
  const [hostPhone, setHostPhone] = useState("");
  const [eventDate, setEventDate] = useState("2027-04-17T11:00");
  const [city, setCity] = useState("Lagos");
  const [venueName, setVenueName] = useState("");
  const [venueAddress, setVenueAddress] = useState("");
  const [mapUrl, setMapUrl] = useState("");
  const [mapUrlManual, setMapUrlManual] = useState(false);

  // Auto-generate Google Maps direction link live as host inputs location details
  useEffect(() => {
    if (mapUrlManual) return;
    setMapUrl(buildAutoGoogleMapsDirectionsUrl(venueName, venueAddress, city));
  }, [venueName, venueAddress, city, mapUrlManual]);
  const [primaryColor, setPrimaryColor] = useState(
    settings.defaultPrimaryColor || "#AF390A"
  );
  const [secondaryColor, setSecondaryColor] = useState(
    settings.defaultSecondaryColor || "#C8A044"
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [checkoutBusy, setCheckoutBusy] = useState(false);

  // Discount code state inside Host Primary Setup Modal
  const [discountInput, setDiscountInput] = useState("");
  const [appliedDiscount, setAppliedDiscount] = useState<DiscountEvaluation | null>(null);
  const [discountBusy, setDiscountBusy] = useState(false);
  const [discountError, setDiscountError] = useState<string | null>(null);
  const [launchingFree, setLaunchingFree] = useState(false);

  const plans = useMemo(() => getPricingPlans(settings), [settings]);
  const selectedPlan = plans.find((p) => p.id === planTier) ?? plans[1];
  const finalAmountNgn = appliedDiscount?.valid
    ? appliedDiscount.finalAmountNgn
    : selectedPlan.priceNgn;
  const isFreeDiscount = Boolean(appliedDiscount?.valid && finalAmountNgn === 0);

  // Re-validate applied discount whenever the host switches package tiers
  useEffect(() => {
    const code = appliedDiscount?.code;
    if (!code) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/discounts/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code, planTier }),
        });
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok || !data.valid) {
          setAppliedDiscount(null);
          setDiscountError(data.error || data.reason || "Code does not apply to this plan.");
        } else {
          setAppliedDiscount(data);
          setDiscountError(null);
        }
      } catch {
        // ignore transient network check
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [planTier, appliedDiscount?.code]);

  async function handleApplyDiscount() {
    const clean = discountInput.trim().toUpperCase();
    if (!clean) {
      setDiscountError("Enter a discount code first.");
      return;
    }
    setDiscountBusy(true);
    setDiscountError(null);
    try {
      const res = await fetch("/api/discounts/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: clean, planTier }),
      });
      const data = await res.json();
      if (!res.ok || !data.valid) {
        setAppliedDiscount(null);
        setDiscountError(data.error || data.reason || "Invalid discount code.");
        return;
      }
      setAppliedDiscount(data);
      setDiscountInput(data.code || clean);
    } catch {
      setDiscountError("Could not validate discount code right now.");
    } finally {
      setDiscountBusy(false);
    }
  }
  const palette = useMemo(
    () => deriveEventPalette(primaryColor, secondaryColor),
    [primaryColor, secondaryColor]
  );
  const liveGuestSlug = useMemo(
    () => previewHashtagSlug(hashtag, title),
    [hashtag, title]
  );

  const refreshHostEvents = useCallback(async () => {
    const res = await fetch("/api/events");
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.events)) {
        setBundles(data.events);
      }
    }
  }, []);

  const verifyPaymentReference = useCallback(
    async (reference: string) => {
      setVerifyingRef(reference);
      setVerifyBanner({
        tone: "info",
        text: `Double-checking payment ${reference} directly with our payment gateway...`,
      });

      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const res = await fetch("/api/paystack/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ reference }),
          });
          const data = await res.json();

          if (data.verified) {
            setVerifyingRef(null);
            setPendingTxs((prev) => prev.filter((t) => t.reference !== reference));
            try {
              localStorage.removeItem("eventic_last_payment_ref");
            } catch {
              // ignore
            }
            if (data.fulfilledSlug) {
              router.replace(`/dashboard/${data.fulfilledSlug}?welcome=1`);
              return;
            }
            await refreshHostEvents();
            setSetupOpen(false);
            setVerifyBanner({
              tone: "success",
              text: "Payment confirmed! Your event website is now live.",
            });
            router.replace("/dashboard");
            return;
          }

          if (data.state === "verifying" && attempt < 3) {
            await new Promise((r) => setTimeout(r, 1500 * attempt));
            continue;
          }

          if (data.state === "verifying") {
            setVerifyingRef(null);
            setVerifyBanner({
              tone: "warning",
              text:
                data.message ||
                `We couldn't get an instant reply from the payment gateway for ${reference}. Your reference is safely saved — click Re-verify below (do not pay twice).`,
              retryRef: reference,
            });
            return;
          }

          // Explicit failed/abandoned
          setVerifyingRef(null);
          setPendingTxs((prev) => prev.filter((t) => t.reference !== reference));
          setVerifyBanner({
            tone: "warning",
            text: data.message || "Payment was not completed. You can retry whenever you are ready.",
          });
          return;
        } catch {
          if (attempt < 3) {
            await new Promise((r) => setTimeout(r, 1500 * attempt));
            continue;
          }
          setVerifyingRef(null);
          setVerifyBanner({
            tone: "warning",
            text: `Temporary network issue while confirming ${reference}. Your payment reference is safe — click Re-verify once your connection stabilizes.`,
            retryRef: reference,
          });
          return;
        }
      }
    },
    [refreshHostEvents, router]
  );

  // Handle return redirect (?reference=EVT_...) OR saved local reference from dropped connection
  useEffect(() => {
    if (urlRef) {
      verifyPaymentReference(urlRef);
      return;
    }

    try {
      const savedRaw = localStorage.getItem("eventic_last_payment_ref");
      if (savedRaw) {
        const saved = JSON.parse(savedRaw) as {
          reference?: string;
          kind?: string;
          createdAt?: number;
        };
        if (
          saved.reference &&
          saved.kind === "event_checkout" &&
          saved.createdAt &&
          Date.now() - saved.createdAt < 30 * 60 * 1000
        ) {
          verifyPaymentReference(saved.reference);
        }
      }
    } catch {
      // ignore
    }
  }, [urlRef, verifyPaymentReference]);

  async function handleReconcilePending() {
    setReconciling(true);
    try {
      const res = await fetch("/api/paystack/reconcile", { method: "POST" });
      const data = await res.json();
      if (res.ok && data.recovered?.length > 0) {
        await refreshHostEvents();
        setPendingTxs([]);
        const firstSlug = data.recovered[0]?.slug;
        if (firstSlug) {
          router.push(`/dashboard/${firstSlug}?welcome=1`);
          return;
        }
        setVerifyBanner({
          tone: "success",
          text: `Recovered ${data.recovered.length} verified payment(s)!`,
        });
      } else {
        setVerifyBanner({
          tone: "info",
          text: "Checked all pending references directly with the payment gateway. No newly settled payments yet.",
        });
      }
    } catch {
      setVerifyBanner({
        tone: "warning",
        text: "Network issue while re-checking pending payments. Please try again in a moment.",
      });
    } finally {
      setReconciling(false);
    }
  }

  async function handleContinueToPay(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!title.trim() || !celebrantNames.trim() || !venueName.trim() || !city.trim()) {
      setFormError("Fill in event title, celebrant names, city, and venue.");
      return;
    }
    if (!hashtag.trim()) {
      setFormError("Enter an event hashtag — it becomes your shareable guest link (/your-hashtag).");
      return;
    }
    if (settings.maintenanceMode) {
      setFormError("New event creation is temporarily paused for maintenance.");
      return;
    }

    // 100% Free Discount: skip Paystack completely and launch directly!
    if (isFreeDiscount && appliedDiscount?.code) {
      setLaunchingFree(true);
      try {
        const res = await fetch("/api/events/launch-with-discount", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...eventSetupPayload,
            discountCode: appliedDiscount.code,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setFormError(data.error || "Could not launch event with discount code.");
          return;
        }
        setSetupOpen(false);
        router.push(`/dashboard/${data.bundle.event.slug}?welcome=1`);
        router.refresh();
      } catch {
        setFormError("Network error while launching your event. Please try again.");
      } finally {
        setLaunchingFree(false);
      }
      return;
    }

    // Direct checkout straight to Paystack (no intermediate modal)
    setCheckoutBusy(true);
    try {
      const result = await startDirectCheckout({
        email: session.email,
        amountNgn: finalAmountNgn,
        prefix: "EVT_PLAN",
        kind: "event_checkout",
        payload: eventSetupPayload,
        returnTo: "/dashboard",
        discountCode: appliedDiscount?.valid ? appliedDiscount.code : undefined,
        metadata: {
          planTier,
          eventTitle: title,
          hashtag,
          discountCode: appliedDiscount?.valid ? appliedDiscount.code : undefined,
        },
      });

      if (!result.redirected) {
        setSetupOpen(false);
        if (result.fulfilledSlug) {
          router.push(`/dashboard/${result.fulfilledSlug}?welcome=1`);
          return;
        }
        await verifyPaymentReference(result.reference);
      }
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Could not start payment right now. Please try again."
      );
      setCheckoutBusy(false);
    }
  }

  function copyGuestLink(slug: string) {
    const url = `${window.location.origin}/${slug}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopiedSlug(slug);
      setTimeout(() => setCopiedSlug(null), 2200);
    });
  }

  const totalSeats = bundles.reduce(
    (sum, b) => sum + b.rsvps.reduce((s, r) => s + r.guestsCount, 0),
    0
  );
  const totalCashNgn = bundles.reduce(
    (sum, b) => sum + b.cashGifts.reduce((s, c) => s + c.amountNgn, 0),
    0
  );
  const totalOutfitNgn = bundles.reduce(
    (sum, b) => sum + b.outfitOrders.reduce((s, o) => s + o.totalAmountNgn, 0),
    0
  );

  const eventSetupPayload = useMemo(
    () => ({
      title: title.trim(),
      celebrantNames: celebrantNames.trim(),
      eventType,
      hashtag: hashtag.trim(),
      hostEmail: session.email,
      hostPhone: hostPhone.trim(),
      eventDate: new Date(eventDate).toISOString(),
      city: city.trim(),
      venueName: venueName.trim(),
      venueAddress: venueAddress.trim() || venueName.trim(),
      mapUrl: mapUrl.trim() || undefined,
      primaryColor,
      secondaryColor,
      planTier,
      weddingMusicStyle: eventType === "wedding" ? weddingMusicStyle : undefined,
      discountCode: appliedDiscount?.valid ? appliedDiscount.code : undefined,
    }),
    [
      title,
      celebrantNames,
      eventType,
      hashtag,
      session.email,
      hostPhone,
      eventDate,
      city,
      venueName,
      venueAddress,
      mapUrl,
      primaryColor,
      secondaryColor,
      planTier,
      weddingMusicStyle,
      appliedDiscount,
    ]
  );

  return (
    <div className="min-h-screen bg-[#F6F1E7] text-[#22130C]">
      <header className="sticky top-0 z-30 border-b border-black/10 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#22130C] font-display text-sm font-bold text-white">
                E
              </span>
              <span className="font-display text-lg font-bold">
                {settings.platformName || "Eventic"}
              </span>
            </Link>
            <span className="hidden rounded-full bg-[#F6F1E7] px-3 py-1 text-xs font-semibold text-[#6B4A38] md:inline-block">
              {session.fullName}
            </span>
          </div>

          {/* Desktop actions */}
          <div className="hidden items-center gap-2.5 md:flex">
            <button
              type="button"
              onClick={() => setSetupOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#AF390A] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#7A2707]"
            >
              <Plus className="h-4 w-4" />
              New Event
            </button>
            <LogoutButton />
          </div>

          {/* Mobile hamburger button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
            className="inline-flex items-center justify-center rounded-xl border border-black/15 bg-white p-2 text-[#22130C] transition hover:bg-black/5 md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile hamburger drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-black/10 bg-white px-4 py-4 md:hidden">
            <div className="mb-3 rounded-2xl bg-[#F6F1E7] px-3.5 py-2.5">
              <p className="text-xs font-bold text-[#22130C]">{session.fullName}</p>
              <p className="text-[11px] text-[#6B4A38]">{session.email}</p>
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setSetupOpen(true);
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#AF390A] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#7A2707]"
              >
                <Plus className="h-4 w-4" />
                Create New Event
              </button>
              <div className="flex justify-center pt-1">
                <LogoutButton />
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10">
        {/* Payment verification / recovery banner */}
        {verifyBanner && (
          <div
            className={`mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-4 text-sm ${
              verifyBanner.tone === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : verifyBanner.tone === "warning"
                ? "border-amber-300 bg-amber-50 text-amber-950"
                : "border-black/10 bg-white text-[#22130C]"
            }`}
          >
            <div className="flex items-center gap-2.5">
              {verifyBanner.tone === "success" ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
              ) : verifyBanner.tone === "warning" ? (
                <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
              ) : (
                <RefreshCw className="h-5 w-5 shrink-0 animate-spin text-[#AF390A]" />
              )}
              <span>{verifyBanner.text}</span>
            </div>
            {verifyBanner.retryRef && (
              <button
                type="button"
                disabled={Boolean(verifyingRef)}
                onClick={() => verifyPaymentReference(verifyBanner.retryRef!)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#22130C] px-4 py-2 text-xs font-bold text-white hover:bg-[#AF390A] disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${verifyingRef ? "animate-spin" : ""}`}
                />
                Re-verify Payment Now
              </button>
            )}
          </div>
        )}

        {/* Pending/Unreconciled payment ledger safety banner */}
        {pendingTxs.length > 0 && !verifyingRef && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 text-xs text-amber-950">
            <div>
              <p className="font-bold">
                Pending Payment Check ({pendingTxs.length})
              </p>
              <p className="mt-0.5">
                If you already paid for{" "}
                <span className="font-mono font-semibold">
                  {pendingTxs[0].reference}
                </span>{" "}
                ({formatNgn(pendingTxs[0].expectedAmountNgn)}) and your network dropped, click
                below to double-check directly with the payment gateway — never pay twice.
              </p>
            </div>
            <button
              type="button"
              disabled={reconciling}
              onClick={handleReconcilePending}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#AF390A] px-4 py-2 text-xs font-bold text-white hover:bg-[#7A2707] disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${reconciling ? "animate-spin" : ""}`}
              />
              {reconciling ? "Double-checking..." : "Double-Check Pending Payments"}
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#AF390A]">
              Verified Host Account · {session.email}
            </p>
            <h1 className="mt-1 font-display text-3xl font-semibold sm:text-4xl">
              Host Dashboard
            </h1>
          </div>
          <button
            type="button"
            onClick={() => setSetupOpen(true)}
            className="inline-flex items-center gap-2 rounded-full bg-[#22130C] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#AF390A]"
          >
            <Plus className="h-4 w-4" />
            Create New Event
          </button>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Events", value: String(bundles.length), icon: Calendar },
            { label: "Seats Booked", value: String(totalSeats), icon: Users },
            { label: "Cash Gifts", value: formatNgn(totalCashNgn), icon: Wallet },
            { label: "Outfit Orders", value: formatNgn(totalOutfitNgn), icon: Shirt },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="rounded-3xl border border-black/10 bg-white p-5"
              >
                <div className="flex items-center justify-between text-[#6B4A38]">
                  <span className="text-xs font-semibold">{stat.label}</span>
                  <Icon className="h-4 w-4 text-[#AF390A]" />
                </div>
                <p className="mt-3 font-display text-2xl font-bold">{stat.value}</p>
              </div>
            );
          })}
        </div>

        {bundles.length === 0 ? (
          <div className="mt-10 rounded-[2rem] border border-black/10 bg-white p-10 text-center">
            <h2 className="font-display text-2xl font-semibold">
              Complete your primary event setup
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#6B4A38]">
              Fill in your event details, pick your hashtag and two event colours, complete
              one-time payment, and immediately unlock your full dashboard plus your{" "}
              <strong>/event-hashtag</strong> guest link.
            </p>
            <button
              type="button"
              onClick={() => setSetupOpen(true)}
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#AF390A] px-6 py-3.5 text-sm font-bold text-white hover:bg-[#7A2707]"
            >
              Set Up Your First Event
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {bundles.map((bundle) => {
              const p = deriveEventPalette(
                bundle.event.primaryColor,
                bundle.event.secondaryColor
              );
              const seats = bundle.rsvps.reduce((s, r) => s + r.guestsCount, 0);
              const cash = bundle.cashGifts.reduce((s, c) => s + c.amountNgn, 0);
              const outfitsSold = bundle.outfitOrders.reduce(
                (s, o) => s + o.quantity,
                0
              );
              const customGifts = bundle.gifts.filter((g) => g.isCustomGuestGift).length;

              return (
                <div
                  key={bundle.event.id}
                  className="flex flex-col justify-between overflow-hidden rounded-[2rem] border bg-white shadow-xs"
                  style={{ borderColor: p.border }}
                >
                  <div
                    className="h-1.5 w-full"
                    style={{
                      background: `linear-gradient(90deg, ${p.accent}, ${p.secondary})`,
                    }}
                  />
                  <div className="p-6">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider"
                          style={{
                            backgroundColor: p.accentSoft,
                            color: p.accent,
                          }}
                        >
                          {bundle.event.eventType}
                        </span>
                        <span className="rounded-full border border-stone-200 bg-stone-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-stone-700">
                          {TIER_LABELS[bundle.event.planTier]}
                        </span>
                        {bundle.event.hostId !== session.userId && (
                          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                            Co-Host
                          </span>
                        )}
                        <span className="flex -space-x-1">
                          <span
                            className="h-4 w-4 rounded-full border border-white"
                            style={{ backgroundColor: bundle.event.primaryColor }}
                          />
                          <span
                            className="h-4 w-4 rounded-full border border-white"
                            style={{ backgroundColor: bundle.event.secondaryColor }}
                          />
                        </span>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                          bundle.event.isPublished
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {bundle.event.isPublished ? "Live" : "Draft"}
                      </span>
                    </div>

                    <h2 className="mt-4 font-display text-2xl font-semibold">
                      {bundle.event.title}
                    </h2>
                    <p className="mt-1 text-sm" style={{ color: p.muted }}>
                      {bundle.event.venueName} · {bundle.event.city}
                    </p>

                    <div className="mt-2 flex items-center gap-2">
                      <span
                        className="rounded-full bg-[#F6F1E7] px-3 py-1 font-mono text-xs font-semibold"
                        style={{ color: p.accent }}
                      >
                        /{bundle.event.slug}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyGuestLink(bundle.event.slug)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#6B4A38] hover:text-[#22130C]"
                      >
                        {copiedSlug === bundle.event.slug ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copy Guest Link
                          </>
                        )}
                      </button>
                    </div>

                    <div
                      className="mt-5 grid grid-cols-2 gap-3 rounded-2xl p-4 text-xs sm:grid-cols-4"
                      style={{ backgroundColor: p.bg }}
                    >
                      <div>
                        <p className="font-bold">{seats}</p>
                        <p style={{ color: p.muted }}>Seats</p>
                      </div>
                      <div>
                        <p className="font-bold">
                          {bundle.pledges.length}
                          {customGifts > 0 ? ` (+${customGifts})` : ""}
                        </p>
                        <p style={{ color: p.muted }}>Pledges</p>
                      </div>
                      <div>
                        <p className="font-bold" style={{ color: p.accent }}>
                          {formatNgn(cash)}
                        </p>
                        <p style={{ color: p.muted }}>Cash</p>
                      </div>
                      <div>
                        <p className="font-bold">{outfitsSold}</p>
                        <p style={{ color: p.muted }}>Outfits</p>
                      </div>
                    </div>

                    <div className="mt-6 flex flex-wrap gap-3">
                      <Link
                        href={`/dashboard/${bundle.event.slug}`}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold transition hover:opacity-90"
                        style={{
                          backgroundColor: p.accent,
                          color: p.accentOnText,
                        }}
                      >
                        Manage Event
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                      <Link
                        href={`/${bundle.event.slug}`}
                        className="inline-flex items-center justify-center gap-1.5 rounded-full border px-4 py-2.5 text-xs font-bold transition hover:bg-black/5"
                        style={{ borderColor: p.border }}
                      >
                        Guest Site
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                      {bundle.event.planTier !== "grand" && (
                        <Link
                          href={`/dashboard/${bundle.event.slug}?openUpgrade=1`}
                          className="inline-flex items-center justify-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-950 transition hover:bg-amber-100"
                        >
                          Upgrade
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* ================= PRIMARY EVENT SETUP MODAL (HOST DASHBOARD) ================= */}
      {setupOpen && (
        <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-black/60 p-4 py-8 backdrop-blur-xs">
          <div
            className="relative my-auto w-full max-w-5xl overflow-hidden rounded-[2rem] border bg-white shadow-2xl"
            style={{ borderColor: palette.border }}
          >
            <div
              className="flex items-center justify-between px-6 py-5 text-white sm:px-8"
              style={{ backgroundColor: palette.curtainBg }}
            >
              <div>
                <p
                  className="text-[11px] font-bold uppercase tracking-[0.22em]"
                  style={{ color: palette.secondary }}
                >
                  Primary Event Setup
                </p>
                <h2 className="mt-1 font-display text-2xl font-semibold sm:text-3xl">
                  Set up your event &amp; unlock your dashboard
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSetupOpen(false)}
                className="rounded-full bg-white/10 p-2 text-white/80 hover:bg-white/20"
                aria-label="Close setup modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-12">
              <form onSubmit={handleContinueToPay} className="space-y-5 lg:col-span-7">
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

                {eventType === "wedding" && (
                  <div>
                    <label className="block text-xs font-semibold">
                      Wedding music style
                    </label>
                    <p className="mt-0.5 text-[11px]" style={{ color: palette.muted }}>
                      We&apos;ll play the most popular song in this style on your site by default. You can change it anytime.
                    </p>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {(
                        [
                          ["christian", "Christian"],
                          ["muslim", "Muslim"],
                          ["general", "General"],
                        ] as const
                      ).map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setWeddingMusicStyle(key)}
                          className="rounded-xl border px-3 py-2 text-xs font-bold transition"
                          style={
                            weddingMusicStyle === key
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
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold">Event Title *</label>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => {
                        setTitleManual(Boolean(e.target.value.trim()));
                        setTitle(e.target.value);
                      }}
                      placeholder="Chidi & Sade 2027"
                      className="mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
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
                      onChange={(e) => {
                        const val = e.target.value;
                        setCelebrantNames(val);
                        if (!titleManual) {
                          setTitle(val);
                        }
                      }}
                      placeholder="Chidi & Sade"
                      className="mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
                      style={{ borderColor: palette.border }}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold">
                      Event Hashtag (Your Guest Link) *
                    </label>
                    <input
                      type="text"
                      required
                      value={hashtag}
                      onChange={(e) => setHashtag(e.target.value)}
                      placeholder="#CHISADE27"
                      className="mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
                      style={{ borderColor: palette.border }}
                    />
                    <p className="mt-1 font-mono text-[11px]" style={{ color: palette.accent }}>
                      Guest link: /{liveGuestSlug}
                    </p>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold">WhatsApp / Phone *</label>
                    <input
                      type="tel"
                      required
                      value={hostPhone}
                      onChange={(e) => setHostPhone(e.target.value)}
                      placeholder="0803 123 4567"
                      className="mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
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
                      className="mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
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
                      className="mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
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
                      className="mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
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
                      className="mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
                      style={{ borderColor: palette.border }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="block text-xs font-semibold">
                      Google Maps Directions Link (Auto-generated)
                    </label>
                    {mapUrlManual && (
                      <button
                        type="button"
                        onClick={() => {
                          setMapUrlManual(false);
                          setMapUrl(
                            buildAutoGoogleMapsDirectionsUrl(venueName, venueAddress, city)
                          );
                        }}
                        className="text-[11px] font-bold underline"
                        style={{ color: palette.accent }}
                      >
                        Reset to Auto Link
                      </button>
                    )}
                  </div>
                  <input
                    type="url"
                    value={mapUrl}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val.trim()) {
                        setMapUrlManual(false);
                        setMapUrl(
                          buildAutoGoogleMapsDirectionsUrl(venueName, venueAddress, city)
                        );
                      } else {
                        setMapUrlManual(true);
                        setMapUrl(val);
                      }
                    }}
                    placeholder="Auto-fills as you type Venue Name, Address & City..."
                    className="mt-1 w-full rounded-xl border px-3.5 py-2 font-mono text-xs outline-none"
                    style={{ borderColor: palette.border }}
                  />
                  <p className="mt-1 text-[11px]" style={{ color: palette.muted }}>
                    Generated live from your event location. Paste a custom pin link anytime
                    or disable Directions later from your dashboard.
                  </p>
                </div>

                <div>
                  <label
                    className="block text-xs font-bold uppercase tracking-wider"
                    style={{ color: palette.muted }}
                  >
                    Your Two Event Colours
                  </label>
                  <div className="mt-2">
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

                {formError && (
                  <p className="rounded-xl bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
                    {formError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={launchingFree || checkoutBusy}
                  className="w-full rounded-full px-6 py-4 text-sm font-bold shadow-md transition hover:opacity-95 disabled:opacity-60"
                  style={{
                    backgroundColor: isFreeDiscount ? "#047857" : palette.accent,
                    color: "#FFFFFF",
                  }}
                >
                  {launchingFree
                    ? `Launching /${liveGuestSlug}...`
                    : checkoutBusy
                    ? "Redirecting to checkout..."
                    : isFreeDiscount
                    ? `Launch /${liveGuestSlug} Free (${appliedDiscount?.code} · ₦0)`
                    : `Pay ${formatNgn(finalAmountNgn)} & Launch /${liveGuestSlug}`}
                </button>
              </form>

              {/* Package selector */}
              <div className="lg:col-span-5">
                <div
                  className="rounded-3xl p-5 text-white sm:p-6"
                  style={{ backgroundColor: palette.curtainBg }}
                >
                  <p
                    className="text-xs font-bold uppercase tracking-widest"
                    style={{ color: palette.secondary }}
                  >
                    Select Package (One-Time)
                  </p>
                  <div className="mt-4 space-y-2.5">
                    {plans.map((plan) => {
                      const active = plan.id === planTier;
                      return (
                        <button
                          key={plan.id}
                          type="button"
                          onClick={() => setPlanTier(plan.id)}
                          className="flex w-full items-start justify-between rounded-2xl border p-3.5 text-left transition"
                          style={{
                            borderColor: active
                              ? palette.secondary
                              : "rgba(255,255,255,0.14)",
                            backgroundColor: active
                              ? "rgba(255,255,255,0.1)"
                              : "transparent",
                          }}
                        >
                          <div>
                            <p className="font-display text-base font-semibold">
                              {plan.name}
                            </p>
                            <p className="mt-0.5 text-[11px] text-white/65">
                              {plan.summary}
                            </p>
                          </div>
                          <span
                            className="shrink-0 font-display text-base font-bold"
                            style={{ color: palette.secondary }}
                          >
                            {formatNgn(plan.priceNgn)}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-5 border-t border-white/15 pt-4">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/70">
                      <Tag className="h-3.5 w-3.5" style={{ color: palette.secondary }} />
                      Discount Code
                    </p>
                    {appliedDiscount?.valid ? (
                      <div className="mt-2.5 rounded-2xl border border-emerald-400/40 bg-emerald-500/15 p-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-emerald-200">
                            {appliedDiscount.code} ({appliedDiscount.label})
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setAppliedDiscount(null);
                              setDiscountInput("");
                              setDiscountError(null);
                            }}
                            className="text-[11px] font-bold text-white/80 underline hover:text-white"
                          >
                            Remove
                          </button>
                        </div>
                        <div className="mt-2 space-y-1 text-[11px] text-white/80">
                          <div className="flex justify-between">
                            <span>Original ({selectedPlan.name})</span>
                            <span className="line-through">
                              {formatNgn(appliedDiscount.originalAmountNgn)}
                            </span>
                          </div>
                          <div className="flex justify-between text-emerald-300">
                            <span>Discount</span>
                            <span>-{formatNgn(appliedDiscount.discountAmountNgn)}</span>
                          </div>
                          <div className="flex justify-between border-t border-white/15 pt-1 text-sm font-bold text-white">
                            <span>Total Due</span>
                            <span>
                              {isFreeDiscount ? "₦0 (Free)" : formatNgn(finalAmountNgn)}
                            </span>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-2 flex gap-2">
                        <input
                          type="text"
                          value={discountInput}
                          onChange={(e) => {
                            setDiscountInput(e.target.value.toUpperCase());
                            setDiscountError(null);
                          }}
                          placeholder="Enter code (e.g. LAUNCH50)"
                          className="min-w-0 flex-1 rounded-xl border border-white/20 bg-white/10 px-3 py-2 font-mono text-xs font-semibold uppercase text-white placeholder:text-white/45 outline-none focus:border-white"
                        />
                        <button
                          type="button"
                          disabled={discountBusy}
                          onClick={handleApplyDiscount}
                          className="shrink-0 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-[#22130C] transition hover:bg-white/90 disabled:opacity-60"
                        >
                          {discountBusy ? "..." : "Apply"}
                        </button>
                      </div>
                    )}
                    {discountError && (
                      <p className="mt-1.5 text-[11px] font-medium text-amber-300">
                        {discountError}
                      </p>
                    )}
                  </div>

                  <div className="mt-5 border-t border-white/15 pt-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-white/60">
                      Included in {selectedPlan.name}
                    </p>
                    <ul className="mt-2.5 space-y-2 text-xs text-white/85">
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
        </div>
      )}

    </div>
  );
}
