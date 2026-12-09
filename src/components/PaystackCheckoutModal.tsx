"use client";

import { useState } from "react";
import { CheckCircle2, CreditCard, Landmark, Lock, Smartphone, X } from "lucide-react";
import { formatNgn } from "@/lib/types";

interface PaystackCheckoutModalProps {
  open: boolean;
  title: string;
  subtitle: string;
  email: string;
  amountNgn: number;
  eventSlug?: string;
  prefix?: string;
  metadata?: Record<string, unknown>;
  onBeforeRedirect?: (reference: string) => void;
  onClose: () => void;
  onSuccess: (reference: string) => Promise<void> | void;
}

export function PaystackCheckoutModal({
  open,
  title,
  subtitle,
  email,
  amountNgn,
  eventSlug,
  prefix = "EVT",
  metadata,
  onBeforeRedirect,
  onClose,
  onSuccess,
}: PaystackCheckoutModalProps) {
  const [channel, setChannel] = useState<"card" | "bank" | "ussd">("card");
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completedRef, setCompletedRef] = useState<string | null>(null);

  if (!open) return null;

  async function handleConfirmPayment() {
    setProcessing(true);
    setError(null);

    try {
      const cleanCallback = `${window.location.origin}${window.location.pathname}`;
      const initRes = await fetch("/api/paystack/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email || "guest@eventic.ng",
          amountNgn,
          eventSlug,
          prefix,
          callbackUrl: cleanCallback,
          metadata,
        }),
      });

      const initData = await initRes.json();
      if (!initRes.ok) {
        throw new Error(initData.error || "Unable to start online payment.");
      }

      if (initData.mode === "live" && initData.authorizationUrl) {
        onBeforeRedirect?.(initData.reference);
        window.location.href = initData.authorizationUrl;
        return;
      }

      await new Promise((r) => setTimeout(r, 650));
      const verifyRes = await fetch("/api/paystack/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference: initData.reference }),
      });
      const verifyData = await verifyRes.json();

      if (!verifyRes.ok || !verifyData.verified) {
        throw new Error("Payment verification failed. Please retry.");
      }

      setCompletedRef(initData.reference);
      await onSuccess(initData.reference);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Payment failed.");
    } finally {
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
                  <div className="space-y-1.5">
                    <div className="flex justify-between font-mono text-sm font-semibold text-gray-900">
                      <span>4084 0840 8408 4081</span>
                      <span>12/29</span>
                    </div>
                    <p>Visa, Mastercard &amp; Verve debit cards accepted in NGN.</p>
                  </div>
                )}
                {channel === "bank" && (
                  <div className="space-y-1">
                    <p className="font-semibold text-gray-900">Instant Bank Transfer</p>
                    <p>
                      One-time account: <strong className="font-mono">9810247510</strong>
                    </p>
                    <p>Confirmed automatically within seconds of transfer.</p>
                  </div>
                )}
                {channel === "ussd" && (
                  <div className="space-y-1">
                    <p className="font-semibold text-gray-900">Bank USSD Code</p>
                    <p className="font-mono text-sm text-gray-900">
                      *737*000*8421# (GTBank, Access, Zenith, UBA &amp; more)
                    </p>
                  </div>
                )}
              </div>

              {error && (
                <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {error}
                </p>
              )}

              <button
                type="button"
                disabled={processing}
                onClick={handleConfirmPayment}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-[#AF390A] px-6 py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-[#7A2707] disabled:opacity-60"
              >
                {processing ? "Confirming Payment..." : `Pay ${formatNgn(amountNgn)} Now`}
              </button>

              <p className="mt-3 text-center text-[11px] text-gray-400">
                Encrypted NGN Checkout · Instant Receipt &amp; Direct Host Settlement
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
