import type { PlanTier, PlatformSettings } from "@/lib/types";

export interface TierEntitlements {
  tier: PlanTier;
  label: string;
  guestCapacity: number;
  canUseAsoEbi: boolean;
  canUseWelcomeCurtain: boolean;
  canUploadCustomMusic: boolean;
  /** Songs unlocked per music category (most popular first); null = every song */
  songsPerCategory: number | null;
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
      songsPerCategory: null,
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
      canUseAsoEbi: false,
      canUseWelcomeCurtain: true,
      canUploadCustomMusic: true,
      songsPerCategory: 3,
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
    songsPerCategory: 1,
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
      summary: "Unlock the Welcome Curtain, 3 songs per music category, custom song uploads, and 1,000 seats.",
      highlights: [
        "Up to 1,000 guest seats",
        "Welcome Curtain splash screen",
        "3 songs per music category + upload your own song",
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
      summary: "Unlock everything: Matching Outfits booking, the full music library, motion graphics, RSVP CSV export and co-host access.",
      highlights: [
        "Up to 5,000 guest seats",
        "Matching Outfits store: guests book & pay for event outfits",
        "Every song in the music library",
        "Motion graphics & sleek event cursor effects",
        "RSVP CSV guest list export",
        "Invite family & planners as dashboard co-hosts",
        ...(currentTier === "celebration"
          ? ["Plus the Welcome Curtain & custom song uploads"]
          : []),
      ],
    });
  }

  return options;
}

export function getGuestCapacityForTier(tier: PlanTier): number {
  return getTierEntitlements(tier).guestCapacity;
}
