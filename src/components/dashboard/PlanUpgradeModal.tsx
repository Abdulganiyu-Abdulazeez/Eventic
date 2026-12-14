"use client";

import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Check,
  Crown,
  Loader2,
  Sparkles,
  Tag,
  X,
} from "lucide-react";
import {
  formatNgn,
  type DiscountEvaluation,
  type FullEventBundle,
  type PlanTier,
  type PlatformSettings,
} from "@/lib/types";
import {
  getUpgradeOptions,
  TIER_LABELS,
  type PlanUpgradeOption,
} from "@/lib/plan-tiers";
import { startDirectCheckout } from "@/lib/checkout-client";

interface PlanUpgradeModalProps {
  open: boolean;
  onClose: () => void;
  bundle: FullEventBundle;
  userEmail: string;
  settings?: PlatformSettings;
  initialTargetTier?: PlanTier;
  accentColor: string;
  onUpgraded: (updatedBundle: FullEventBundle) => void;
}

export function PlanUpgradeModal({
  open,
  onClose,
  bundle,
  userEmail,
  settings,
  initialTargetTier,
  accentColor,
  onUpgraded,
}: PlanUpgradeModalProps) {
  const options: PlanUpgradeOption[] = getUpgradeOptions(
    bundle.event.planTier,
    settings
  );

  const [selectedTier, setSelectedTier] = useState<PlanTier>(
    initialTargetTier &&
      options.some((o) => o.targetTier === initialTargetTier)
      ? initialTargetTier
      : options[0]?.targetTier || "grand"
  );
  const [discountInput, setDiscountInput] = useState("");
  const [discountEval, setDiscountEval] = useState<DiscountEvaluation | null>(
    null
  );
  const [checkingCode, setCheckingCode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const validInitial =
      initialTargetTier &&
      options.some((o) => o.targetTier === initialTargetTier)
        ? initialTargetTier
        : options[0]?.targetTier || "grand";
    setSelectedTier(validInitial);
    setDiscountInput("");
    setDiscountEval(null);
    setErrorMsg(null);
  }, [open, initialTargetTier, bundle.event.planTier]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null;

  const activeOption =
    options.find((o) => o.targetTier === selectedTier) || options[0];

  const finalAmountNgn =
    discountEval?.valid && discountEval.code
      ? discountEval.finalAmountNgn
      : activeOption?.upgradeDifferenceNgn ?? 0;
  const isFreeUpgrade = finalAmountNgn === 0;

  async function handleValidateDiscount() {
    const code = discountInput.trim();
    if (!code || !activeOption) {
      setDiscountEval(null);
      return;
    }
    setCheckingCode(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/events/${encodeURIComponent(
          bundle.event.slug
        )}/upgrade?targetTier=${encodeURIComponent(
          activeOption.targetTier
        )}&discountCode=${encodeURIComponent(code)}`
      );
      const data = await res.json();
      if (!res.ok) {
        setDiscountEval(null);
        setErrorMsg(data.error || "Could not validate discount code.");
      } else {
        setDiscountEval(data.discountQuote || null);
      }
    } catch {
      setErrorMsg("Network error checking discount code.");
    } finally {
      setCheckingCode(false);
    }
  }

  async function handleUpgradeSubmit() {
    if (!activeOption) return;
    setBusy(true);
    setErrorMsg(null);
    const appliedCode = discountEval?.valid ? discountEval.code : undefined;

    try {
      if (isFreeUpgrade) {
        const res = await fetch(
          `/api/events/${encodeURIComponent(bundle.event.slug)}/upgrade`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              targetTier: activeOption.targetTier,
              discountCode: appliedCode,
            }),
          }
        );
        const data = await res.json();
        if (!res.ok || !data.bundle) {
          throw new Error(data.error || "Could not apply free upgrade.");
        }
        onUpgraded(data.bundle);
        onClose();
        return;
      }

      const result = await startDirectCheckout({
        email: userEmail || "host@eventic.ng",
        amountNgn: finalAmountNgn,
        eventSlug: bundle.event.slug,
        prefix: "EVT_UPG",
        kind: "plan_upgrade",
        discountCode: appliedCode,
        returnTo: `/dashboard/${bundle.event.slug}`,
        payload: {
          targetTier: activeOption.targetTier,
          fromTier: bundle.event.planTier,
          discountCode: appliedCode,
        },
        metadata: {
          targetTier: activeOption.targetTier,
          fromTier: bundle.event.planTier,
        },
      });

      if (!result.redirected) {
        // Local simulator completed inline — refresh event bundle
        const refreshRes = await fetch(
          `/api/events/${encodeURIComponent(bundle.event.slug)}`
        );
        const refreshData = await refreshRes.json();
        if (refreshData.bundle) {
          onUpgraded(refreshData.bundle);
        }
        onClose();
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to start plan upgrade."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl sm:p-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close upgrade modal"
          className="absolute right-4 top-4 rounded-full p-2 text-stone-500 transition hover:bg-stone-100 hover:text-stone-900"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-500">
          <Crown className="h-4 w-4" style={{ color: accentColor }} />
          Current Plan: {TIER_LABELS[bundle.event.planTier]}
        </div>
        <h2 className="mt-1 font-display text-2xl font-bold text-stone-900">
          Upgrade {bundle.event.title}
        </h2>
        <p className="mt-1 text-sm text-stone-600">
          Pay only the difference between your current tier and your new tier. All your guests, gifts, and settings stay intact.
        </p>

        {options.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
            <p className="font-bold">You are already on the Grand Plan.</p>
            <p className="mt-1 text-xs">
              Every Eventic feature — motion graphics, sleek cursor effects, RSVP CSV export, full Story Music uploads, Matching Outfits store, and multi-coordinator access — is unlocked.
            </p>
          </div>
        ) : (
          <>
            <div
              className={`mt-5 grid gap-4 ${
                options.length > 1 ? "sm:grid-cols-2" : "grid-cols-1"
              }`}
            >
              {options.map((opt) => {
                const isSelected = opt.targetTier === activeOption?.targetTier;
                return (
                  <button
                    key={opt.targetTier}
                    type="button"
                    onClick={() => {
                      setSelectedTier(opt.targetTier);
                      setDiscountEval(null);
                      setErrorMsg(null);
                    }}
                    className={`rounded-2xl border-2 p-5 text-left transition ${
                      isSelected
                        ? "bg-stone-50/90 shadow-sm"
                        : "border-stone-200 hover:border-stone-300"
                    }`}
                    style={
                      isSelected ? { borderColor: accentColor } : undefined
                    }
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-bold text-stone-900">
                        {opt.targetTier === "grand" && (
                          <Sparkles
                            className="h-4 w-4"
                            style={{ color: accentColor }}
                          />
                        )}
                        {opt.targetLabel}
                      </span>
                      <span className="rounded-full bg-stone-900 px-2.5 py-0.5 text-[11px] font-bold text-white">
                        +{formatNgn(opt.upgradeDifferenceNgn)}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-stone-500">
                      Full tier price {formatNgn(opt.targetFullPriceNgn)} minus{" "}
                      {formatNgn(opt.currentPriceNgn)} already paid
                    </p>
                    <p className="mt-2.5 text-xs text-stone-600">{opt.summary}</p>
                    <ul className="mt-3 space-y-1.5">
                      {opt.highlights.map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-2 text-xs text-stone-700"
                        >
                          <Check
                            className="mt-0.5 h-3.5 w-3.5 shrink-0"
                            style={{ color: accentColor }}
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </button>
                );
              })}
            </div>

            {/* Discount Code */}
            <div className="mt-5 rounded-2xl border border-stone-200 bg-stone-50 p-4">
              <label className="flex items-center gap-1.5 text-xs font-bold text-stone-700">
                <Tag className="h-3.5 w-3.5" />
                Have a discount code? (Optional)
              </label>
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  value={discountInput}
                  onChange={(e) => {
                    setDiscountInput(e.target.value.toUpperCase());
                    if (discountEval) setDiscountEval(null);
                  }}
                  placeholder="Enter promo code"
                  className="flex-1 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm uppercase tracking-wide outline-none focus:border-stone-900"
                />
                <button
                  type="button"
                  onClick={handleValidateDiscount}
                  disabled={checkingCode || !discountInput.trim()}
                  className="rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-stone-800 disabled:opacity-50"
                >
                  {checkingCode ? "Checking..." : "Apply"}
                </button>
              </div>
              {discountEval && (
                <p
                  className={`mt-2 text-xs font-semibold ${
                    discountEval.valid ? "text-emerald-700" : "text-red-600"
                  }`}
                >
                  {discountEval.valid
                    ? `${discountEval.code} applied — you save ${formatNgn(
                        discountEval.discountAmountNgn
                      )}${
                        discountEval.isFree
                          ? " (100% free — no payment required!)"
                          : ""
                      }.`
                    : discountEval.reason || "Invalid discount code."}
                </p>
              )}
            </div>

            {errorMsg && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
                {errorMsg}
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-stone-200 pt-5">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                  Upgrade Balance Due
                </p>
                <div className="flex items-baseline gap-2">
                  <span className="font-display text-2xl font-bold text-stone-900">
                    {formatNgn(finalAmountNgn)}
                  </span>
                  {discountEval?.valid &&
                    discountEval.discountAmountNgn > 0 &&
                    activeOption && (
                      <span className="text-xs text-stone-400 line-through">
                        {formatNgn(activeOption.upgradeDifferenceNgn)}
                      </span>
                    )}
                </div>
              </div>

              <button
                type="button"
                onClick={handleUpgradeSubmit}
                disabled={busy || !activeOption}
                className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
                style={{ backgroundColor: accentColor }}
              >
                {busy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Processing...
                  </>
                ) : isFreeUpgrade ? (
                  <>
                    Unlock {activeOption?.targetLabel} Free
                    <ArrowUpRight className="h-4 w-4" />
                  </>
                ) : (
                  <>
                    Pay {formatNgn(finalAmountNgn)} &amp; Upgrade to{" "}
                    {activeOption?.targetLabel}
                    <ArrowUpRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
