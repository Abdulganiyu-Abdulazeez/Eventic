import {
  formatNgn,
  type DiscountCodeRecord,
  type DiscountEvaluation,
  type PlanTier,
} from "@/lib/types";

const PLAN_LABELS: Record<PlanTier, string> = {
  celebration: "Basic",
  royal: "Popular",
  grand: "Grand",
};

export function normalizeDiscountCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "")
    .slice(0, 32);
}

export function formatDiscountScope(plans: DiscountCodeRecord["applicablePlans"]): string {
  if (!plans || plans.length === 0 || plans.includes("all")) {
    return "All Plans";
  }
  return plans
    .filter((p): p is PlanTier => p === "celebration" || p === "royal" || p === "grand")
    .map((p) => PLAN_LABELS[p])
    .join(", ");
}

export function formatDiscountLabel(discount: DiscountCodeRecord): string {
  if (discount.discountType === "percentage") {
    return `${discount.discountValue}% OFF`;
  }
  return `${formatNgn(discount.discountValue)} OFF`;
}

export function evaluateDiscountForPlan(
  discount: DiscountCodeRecord | null,
  planTier: PlanTier,
  originalAmountNgn: number
): DiscountEvaluation {
  if (!discount) {
    return {
      valid: false,
      reason: "Discount code not found. Double-check the spelling and try again.",
      originalAmountNgn,
      discountAmountNgn: 0,
      finalAmountNgn: originalAmountNgn,
      isFree: false,
    };
  }

  if (!discount.isActive) {
    return {
      valid: false,
      reason: `Discount code ${discount.code} is currently paused.`,
      originalAmountNgn,
      discountAmountNgn: 0,
      finalAmountNgn: originalAmountNgn,
      isFree: false,
    };
  }

  if (discount.expiresAt && new Date(discount.expiresAt).getTime() < Date.now()) {
    return {
      valid: false,
      reason: `Discount code ${discount.code} has expired.`,
      originalAmountNgn,
      discountAmountNgn: 0,
      finalAmountNgn: originalAmountNgn,
      isFree: false,
    };
  }

  if (
    typeof discount.maxUses === "number" &&
    discount.maxUses > 0 &&
    discount.timesUsed >= discount.maxUses
  ) {
    return {
      valid: false,
      reason: `Discount code ${discount.code} has reached its maximum redemptions.`,
      originalAmountNgn,
      discountAmountNgn: 0,
      finalAmountNgn: originalAmountNgn,
      isFree: false,
    };
  }

  const plans = discount.applicablePlans || ["all"];
  const applies = plans.includes("all") || plans.includes(planTier);
  if (!applies) {
    return {
      valid: false,
      reason: `${discount.code} only applies to ${formatDiscountScope(plans)} plan(s), not ${PLAN_LABELS[planTier]}.`,
      originalAmountNgn,
      discountAmountNgn: 0,
      finalAmountNgn: originalAmountNgn,
      isFree: false,
    };
  }

  let discountAmountNgn = 0;
  if (discount.discountType === "percentage") {
    const pct = Math.max(1, Math.min(100, discount.discountValue));
    discountAmountNgn =
      pct >= 100
        ? originalAmountNgn
        : Math.round((originalAmountNgn * pct) / 100);
  } else {
    discountAmountNgn = Math.min(originalAmountNgn, Math.max(0, discount.discountValue));
  }

  const finalAmountNgn = Math.max(0, originalAmountNgn - discountAmountNgn);

  return {
    valid: true,
    code: discount.code,
    description: discount.description,
    discountType: discount.discountType,
    discountValue: discount.discountValue,
    originalAmountNgn,
    discountAmountNgn,
    finalAmountNgn,
    isFree: finalAmountNgn === 0,
    label: formatDiscountLabel(discount),
  };
}
