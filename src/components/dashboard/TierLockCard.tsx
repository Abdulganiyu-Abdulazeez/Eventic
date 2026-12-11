"use client";

import { ArrowUpRight, Lock } from "lucide-react";
import { formatNgn, type PlanTier } from "@/lib/types";
import { TIER_LABELS } from "@/lib/plan-tiers";

interface TierLockCardProps {
  title: string;
  description: string;
  requiredTier: "royal" | "grand";
  upgradeDifferenceNgn?: number;
  onUpgradeClick: (targetTier: PlanTier) => void;
  compact?: boolean;
}

export function TierLockCard({
  title,
  description,
  requiredTier,
  upgradeDifferenceNgn,
  onUpgradeClick,
  compact = false,
}: TierLockCardProps) {
  const tierLabel = TIER_LABELS[requiredTier];
  const priceTag =
    typeof upgradeDifferenceNgn === "number" && upgradeDifferenceNgn > 0
      ? ` (+${formatNgn(upgradeDifferenceNgn)})`
      : "";

  if (compact) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300/80 bg-amber-50/90 px-4 py-3 text-sm">
        <div className="flex items-start gap-2.5">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <p className="font-bold text-amber-950">{title}</p>
            <p className="text-xs text-amber-900/80">{description}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onUpgradeClick(requiredTier)}
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-900 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-amber-800"
        >
          Upgrade to {tierLabel}
          {priceTag}
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-amber-300/80 bg-gradient-to-br from-amber-50 via-white to-amber-50/40 p-6 text-center shadow-sm sm:p-8">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
        <Lock className="h-5 w-5" />
      </div>
      <span className="mt-4 inline-flex items-center rounded-full bg-amber-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-900">
        {tierLabel} Plan Feature
      </span>
      <h3 className="mt-3 font-display text-xl font-bold text-stone-900">
        {title}
      </h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-stone-600">
        {description}
      </p>
      <button
        type="button"
        onClick={() => onUpgradeClick(requiredTier)}
        className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-stone-900 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-stone-800"
      >
        Upgrade to {tierLabel}
        {priceTag}
        <ArrowUpRight className="h-4 w-4" />
      </button>
    </div>
  );
}
