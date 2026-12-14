import type { EventType, PlanTier, StoryMusicTrack } from "@/lib/types";

/** Library categories admins upload into and hosts browse by. */
export const MUSIC_CATEGORIES = [
  "Christian Wedding",
  "Muslim Wedding",
  "Birthday Party",
  "Christmas & Festive",
  "Owambe & Afrobeats",
  "Romantic",
  "Gospel",
  "Instrumental",
] as const;

export type WeddingMusicStyle = "christian" | "muslim" | "general";

/**
 * Songs a host may use from EACH category:
 * Basic = 1 (the most popular), Popular = 3, Grand = every song.
 */
export function getSongsPerCategory(tier: PlanTier): number | null {
  if (tier === "grand") return null;
  if (tier === "royal") return 3;
  return 1;
}

function byPopularity(a: StoryMusicTrack, b: StoryMusicTrack): number {
  const ra = a.popularityRank ?? Number.POSITIVE_INFINITY;
  const rb = b.popularityRank ?? Number.POSITIVE_INFINITY;
  if (ra !== rb) return ra - rb;
  return a.createdAt.localeCompare(b.createdAt);
}

/** Active tracks the plan unlocks, most popular first within each category. */
export function getAllowedTracks(
  tracks: StoryMusicTrack[],
  tier: PlanTier
): StoryMusicTrack[] {
  const limit = getSongsPerCategory(tier);
  const byCategory = new Map<string, StoryMusicTrack[]>();
  for (const t of tracks) {
    if (!t.isActive) continue;
    const key = t.category.trim().toLowerCase();
    const list = byCategory.get(key) || [];
    list.push(t);
    byCategory.set(key, list);
  }
  const allowed: StoryMusicTrack[] = [];
  for (const list of byCategory.values()) {
    list.sort(byPopularity);
    allowed.push(...(limit === null ? list : list.slice(0, limit)));
  }
  return allowed;
}

/** Categories that suit an event, in order of preference. */
export function getPreferredCategories(
  eventType: EventType,
  weddingStyle?: WeddingMusicStyle
): string[] {
  switch (eventType) {
    case "wedding":
      // "Wedding" covers songs uploaded before the categories were split
      if (weddingStyle === "muslim") return ["Muslim Wedding", "Wedding", "Romantic", "Owambe & Afrobeats"];
      if (weddingStyle === "christian") return ["Christian Wedding", "Wedding", "Gospel", "Romantic"];
      return ["Wedding", "Christian Wedding", "Muslim Wedding", "Romantic", "Owambe & Afrobeats"];
    case "birthday":
      return ["Birthday Party", "Owambe & Afrobeats", "Christmas & Festive"];
    case "anniversary":
      return ["Romantic", "Christian Wedding", "Instrumental"];
    case "naming":
      return ["Gospel", "Instrumental", "Owambe & Afrobeats"];
    case "graduation":
      return ["Owambe & Afrobeats", "Birthday Party"];
    default:
      return ["Owambe & Afrobeats", "Christmas & Festive", "Birthday Party"];
  }
}

/** The most popular song the plan unlocks for this kind of event (played by default). */
export function pickDefaultTrack(
  tracks: StoryMusicTrack[],
  tier: PlanTier,
  eventType: EventType,
  weddingStyle?: WeddingMusicStyle
): StoryMusicTrack | null {
  const allowed = getAllowedTracks(tracks, tier);
  for (const category of getPreferredCategories(eventType, weddingStyle)) {
    const match = allowed
      .filter((t) => t.category.trim().toLowerCase() === category.toLowerCase())
      .sort(byPopularity)[0];
    if (match) return match;
  }
  return null;
}
