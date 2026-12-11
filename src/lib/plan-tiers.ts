import type { PlanTier, PlatformSettings } from "@/lib/types";

export interface TierEntitlements {
  tier: PlanTier;
  label: string;
  guestCapacity: number;
  canUseAsoEbi: boolean;
  canUseWelcomeCurtain: boolean;
  canUploadCustomMusic: boolean;
  /** null = unlimited curated Story Music library tracks; number = max allowed tracks */
  maxLibrarySongs: number | null;
  canExportRsvpCsv: boolean;
  canInviteCoordinators: boolean;
  /** null = unlimited dashboard users/coordinators; 1 = event owner only */
  maxDashboardUsers: number | null;
  canUseMotionEffects: boolean;
}

export interface PlanUpgradeOption {
  targetTier: PlanTier;
  targetLabel: string;
  currentPriceNgn: number;
  targetFullPriceNgn: number;
  upgradeDifferenceNgn: number;
  summary: string;
  highlights: string[];
}

export const TIER_RANK: Record<PlanTier, number> = {
  celebration: 0,
  royal: 1,
  grand: 2,
};

export const TIER_LABELS: Record<PlanTier, string> = {
  celebration: "Basic",
  royal: "Popular",
  grand: "Grand",
};

export function getTierEntitlements(planTier: PlanTier): TierEntitlements {
  if (planTier === "grand") {
    return {
      tier: "grand",
      label: "Grand",
      guestCapacity: 5000,
      canUseAsoEbi: true,
      canUseWelcomeCurtain: true,
      canUploadCustomMusic: true,
      maxLibrarySongs: null,
      canExportRsvpCsv: true,
      canInviteCoordinators: true,
      maxDashboardUsers: null,
      canUseMotionEffects: true,
    };
  }

  if (planTier === "royal") {
    return {
      tier: "royal",
      label: "Popular",
      guestCapacity: 1000,
      canUseAsoEbi: true,
      canUseWelcomeCurtain: true,
      canUploadCustomMusic: true,
      maxLibrarySongs: null,
      canExportRsvpCsv: false,
      canInviteCoordinators: false,
      maxDashboardUsers: 1,
      canUseMotionEffects: false,
    };
  }

  return {
    tier: "celebration",
    label: "Basic",
    guestCapacity: 250,
    canUseAsoEbi: false,
    canUseWelcomeCurtain: false,
    canUploadCustomMusic: false,
    maxLibrarySongs: 2,
    canExportRsvpCsv: false,
    canInviteCoordinators: false,
    maxDashboardUsers: 1,
    canUseMotionEffects: false,
  };
}

export function getPlanBasePriceNgn(
  tier: PlanTier,
  settings?: PlatformSettings
): number {
  if (tier === "grand") return settings?.grandPriceNgn ?? 50000;
  if (tier === "royal") return settings?.royalPriceNgn ?? 30000;
  return settings?.celebrationPriceNgn ?? 20000;
}

export function isValidUpgradeTarget(
  currentTier: PlanTier,
  targetTier: PlanTier
): boolean {
  return TIER_RANK[targetTier] > TIER_RANK[currentTier];
}

export function getUpgradeDifferenceNgn(
  currentTier: PlanTier,
  targetTier: PlanTier,
  settings?: PlatformSettings
): number {
  if (!isValidUpgradeTarget(currentTier, targetTier)) return 0;
  const currentPrice = getPlanBasePriceNgn(currentTier, settings);
  const targetPrice = getPlanBasePriceNgn(targetTier, settings);
  return Math.max(0, targetPrice - currentPrice);
}

export function getUpgradeOptions(
  currentTier: PlanTier,
  settings?: PlatformSettings
): PlanUpgradeOption[] {
  const currentPrice = getPlanBasePriceNgn(currentTier, settings);
  const options: PlanUpgradeOption[] = [];

  if (TIER_RANK[currentTier] < TIER_RANK.royal) {
    const royalPrice = getPlanBasePriceNgn("royal", settings);
    options.push({
      targetTier: "royal",
      targetLabel: "Popular",
      currentPriceNgn: currentPrice,
      targetFullPriceNgn: royalPrice,
      upgradeDifferenceNgn: Math.max(0, royalPrice - currentPrice),
      summary: "Unlock Aso Ebi store, Welcome Curtain, full music library, custom song uploads, and 1,000 seats.",
      highlights: [
        "Up to 1,000 guest seats",
        "Aso Ebi & outfit booking store with size tracking",
        "Welcome Curtain splash screen",
        "Full Story Music library + upload your own song",
      ],
    });
  }

  if (TIER_RANK[currentTier] < TIER_RANK.grand) {
    const grandPrice = getPlanBasePriceNgn("grand", settings);
    options.push({
      targetTier: "grand",
      targetLabel: "Grand",
      currentPriceNgn: currentPrice,
      targetFullPriceNgn: grandPrice,
      upgradeDifferenceNgn: Math.max(0, grandPrice - currentPrice),
      summary: "Unlock everything — motion graphics, sleek cursor effects, RSVP CSV export, and multi-coordinator access.",
      highlights: [
        "Up to 5,000 / unlimited guest seats",
        "Motion graphics & sleek event cursor effects",
        "RSVP CSV guest list export",
        "Invite family & planners as dashboard co-hosts",
        ...(currentTier === "celebration"
          ? ["Plus Aso Ebi store, Welcome Curtain & full custom music"]
          : []),
      ],
    });
  }

  return options;
}

export function getGuestCapacityForTier(tier: PlanTier): number {
  return getTierEntitlements(tier).guestCapacity;
}
