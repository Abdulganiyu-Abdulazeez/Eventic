"use client";

import { useState } from "react";
import {
  CheckCircle2,
  CreditCard,
  Landmark,
  Lock,
  RefreshCw,
  Smartphone,
  X,
} from "lucide-react";
import { formatNgn, type PaymentTransactionKind } from "@/lib/types";

interface PaystackCheckoutModalProps {
  open: boolean;
  title: string;
  subtitle: string;
  email: string;
  amountNgn: number;
  eventSlug?: string;
  prefix?: string;
  kind?: PaymentTransactionKind;
  payload?: Record<string, unknown>;
  returnTo?: string;
  metadata?: Record<string, unknown>;
  onBeforeRedirect?: (reference: string) => void;
  onClose: () => void;
  onSuccess: (reference: string, fulfilledSlug?: string) => Promise<void> | void;
}

export function PaystackCheckoutModal({
  open,
  title,
  subtitle,
  email,
  amountNgn,
  eventSlug,
  prefix = "EVT",
  kind,
  payload,
  returnTo,
  metadata,
  onBeforeRedirect,
  onClose,
  onSuccess,
}: PaystackCheckoutModalProps) {
  const [channel, setChannel] = useState<"card" | "bank" | "ussd">("card");
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completedRef, setCompletedRef] = useState<string | null>(null);
  const [pendingVerifyRef, setPendingVerifyRef] = useState<string | null>(null);

  if (!open) return null;

  async function verifyReferenceWithRetry(reference: string) {
    setProcessing(true);
    setError(null);
    try {
      let lastMessage = "Could not confirm payment yet. Click Re-verify in a moment.";
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const verifyRes = await fetch("/api/paystack/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              reference,
              kind,
              payload,
              eventSlug,
            }),
          });
          const verifyData = await verifyRes.json();

          if (verifyData.verified) {
            setPendingVerifyRef(null);
            setCompletedRef(reference);
            await onSuccess(reference, verifyData.fulfilledSlug);
            return;
          }

          if (verifyData.state === "verifying" && attempt < 3) {
            lastMessage = verifyData.message || lastMessage;
            await new Promise((r) => setTimeout(r, 1200 * attempt));
            continue;
          }

          if (verifyData.state === "verifying") {
            setPendingVerifyRef(reference);
            setError(
              verifyData.message ||
                `Still confirming reference ${reference}. Your money is safe — click Re-verify below.`
            );
            return;
          }

          throw new Error(verifyData.message || "Payment was not completed.");
        } catch (err) {
          if (attempt < 3) {
            await new Promise((r) => setTimeout(r, 1200 * attempt));
            continue;
          }
          setPendingVerifyRef(reference);
          setError(
            err instanceof Error
              ? `${err.message} (Ref: ${reference} — click Re-verify to double-check without paying again.)`
              : `Network error checking payment (${reference}). Click Re-verify without paying again.`
          );
          return;
        }
      }
      setPendingVerifyRef(reference);
      setError(lastMessage);
    } finally {
      setProcessing(false);
    }
  }

  async function handleConfirmPayment() {
    setProcessing(true);
    setError(null);

    try {
      const targetReturn = returnTo || `${window.location.pathname}`;
      const initRes = await fetch("/api/paystack/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email || "guest@eventic.ng",
          amountNgn,
          eventSlug,
          prefix,
          kind,
          payload,
          returnTo: targetReturn,
          metadata,
        }),
      });

      const initData = await initRes.json();
      if (!initRes.ok) {
        throw new Error(initData.error || "Unable to start online payment.");
      }

      if (initData.mode === "live" && initData.authorizationUrl) {
        try {
          localStorage.setItem(
            "eventic_last_payment_ref",
            JSON.stringify({
              reference: initData.reference,
              kind,
              eventSlug,
              createdAt: Date.now(),
            })
          );
        } catch {
          // ignore storage quota
        }
        onBeforeRedirect?.(initData.reference);
        window.location.href = initData.authorizationUrl;
        return;
      }

      await new Promise((r) => setTimeout(r, 500));
      await verifyReferenceWithRetry(initData.reference);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Network error starting checkout. Please check your connection and try again."
      );
      setProcessing(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="flex items-center justify-between bg-[#1D120C] px-6 py-5 text-white">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-[#D8B463]">
              <Lock className="h-3.5 w-3.5" />
              Secure Online Checkout
            </div>
            <h3 className="mt-1 text-lg font-bold">{title}</h3>
            <p className="text-xs text-white/70">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-white/10 p-2 text-white/80 transition hover:bg-white/20"
            aria-label="Close payment modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6">
          {completedRef ? (
            <div className="py-6 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h4 className="mt-4 font-display text-2xl font-semibold text-[#22130C]">
                Payment Confirmed
              </h4>
              <p className="mt-1 text-sm text-[#6B4A38]">
                {formatNgn(amountNgn)} received cleanly.
              </p>
              <p className="mt-2 rounded-full bg-[#F6F1E7] px-3 py-1 font-mono text-xs text-[#6B4A38]">
                Ref: {completedRef}
              </p>
              <button
                type="button"
                onClick={() => {
                  setCompletedRef(null);
                  onClose();
                }}
                className="mt-6 w-full rounded-full bg-[#AF390A] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#7A2707]"
              >
                Done
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between rounded-2xl border border-black/10 bg-[#F6F1E7]/70 px-4 py-3">
                <span className="text-xs font-medium text-[#6B4A38]">
                  Receipt to{" "}
                  <strong className="text-[#22130C]">
                    {email || "guest@eventic.ng"}
                  </strong>
                </span>
                <span className="font-display text-xl font-bold text-[#22130C]">
                  {formatNgn(amountNgn)}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2">
                {[
                  { id: "card", label: "Card", icon: CreditCard },
                  { id: "bank", label: "Transfer", icon: Landmark },
                  { id: "ussd", label: "USSD", icon: Smartphone },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = channel === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setChannel(opt.id as "card" | "bank" | "ussd")}
                      className={`flex flex-col items-center gap-1 rounded-2xl border px-3 py-3 text-xs font-semibold transition ${
                        active
                          ? "border-[#AF390A] bg-[#AF390A]/10 text-[#22130C]"
                          : "border-gray-200 text-gray-600 hover:bg-gray-50"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 rounded-2xl border border-gray-200 bg-gray-50/70 p-4 text-xs text-gray-600">
                {channel === "card" && (
                  <p>Visa, Mastercard &amp; Verve debit cards accepted in NGN with automatic server double-check.</p>
                )}
                {channel === "bank" && (
                  <p>Instant Nigerian bank transfer — automatically verified even if your connection flickers.</p>
                )}
                {channel === "ussd" && (
                  <p>Quick bank USSD checkout supported across GTBank, Access, Zenith, UBA, FirstBank &amp; more.</p>
                )}
              </div>

              {error && (
                <div className="mt-3 rounded-xl bg-amber-50 px-3 py-2.5 text-xs font-medium text-amber-900">
                  <p>{error}</p>
                  {pendingVerifyRef && (
                    <button
                      type="button"
                      disabled={processing}
                      onClick={() => verifyReferenceWithRetry(pendingVerifyRef)}
                      className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#22130C] px-3.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#AF390A]"
                    >
                      <RefreshCw className={`h-3 w-3 ${processing ? "animate-spin" : ""}`} />
                      Re-verify Payment ({pendingVerifyRef})
                    </button>
                  )}
                </div>
              )}

              <button
                type="button"
                disabled={processing}
                onClick={
                  pendingVerifyRef
                    ? () => verifyReferenceWithRetry(pendingVerifyRef)
                    : handleConfirmPayment
                }
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-[#AF390A] px-6 py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-[#7A2707] disabled:opacity-60"
              >
                {processing
                  ? "Verifying & Securing Payment..."
                  : pendingVerifyRef
                  ? "Re-verify Payment Status"
                  : `Pay ${formatNgn(amountNgn)} Now`}
              </button>

              <p className="mt-3 text-center text-[11px] text-gray-400">
                Protected by automatic reference ledger &amp; double-check verification
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
