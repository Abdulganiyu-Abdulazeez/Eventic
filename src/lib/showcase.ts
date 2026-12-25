import type { EventRecord, EventType, FullEventBundle } from "./types";
import { parseMoment, type Moment } from "./event-moment";
import { PRAYER_PRESETS, type EventDesign, type Tradition } from "./event-design";

export interface Look {
  /** Colour pair, as read out on the landing page. */
  name: string;
  a: string;
  b: string;
  who: string;
  type: EventType;
  faith: Tradition;
  demo: string;
  subtitle: string;
  hashtag: string;
  quote: string;
}

/** The celebrations the landing page plays. They dress the two demo events and are never saved. */
export const LOOKS: Look[] = [
  { name: "Burnt orange and champagne", a: "#AF390A", b: "#C8A044", who: "Amara & Tunde", type: "wedding", faith: "mixed", demo: "amara-and-tunde-2026", subtitle: "Traditional Engagement & Wedding Reception", hashtag: "#AMATUNDE27", quote: "Two families are becoming one, and we want you in the room when it happens." },
  { name: "Emerald and gold", a: "#0B6B4F", b: "#E0B354", who: "Halima & Yusuf", type: "wedding", faith: "muslim", demo: "amara-and-tunde-2026", subtitle: "Nikkah & Walimah", hashtag: "#HALIYU27", quote: "Your duas are the first gift we are asking for. Come and eat with us." },
  { name: "Wine and blush", a: "#8E2448", b: "#E3A6A1", who: "Zainab at 30", type: "birthday", faith: "muslim", demo: "zainab-at-30", subtitle: "Birthday Dinner & Dancing", hashtag: "#ZEEAT30", quote: "Thirty years, and every one of you is in the story. Come and dance." },
  { name: "Royal blue and silver", a: "#1F3FA8", b: "#C9D3E6", who: "Dr. Ifeanyi", type: "graduation", faith: "christian", demo: "zainab-at-30", subtitle: "Graduation Thanksgiving & Lunch", hashtag: "#DRIFEANYI", quote: "The books are closed for now. Thank you for every prayer and every transport fare." },
  { name: "Purple and lilac", a: "#5B2A86", b: "#D7B8F3", who: "Baby Ireti", type: "naming", faith: "general", demo: "zainab-at-30", subtitle: "Naming Ceremony", hashtag: "#WELCOMEIRETI", quote: "Our small person has arrived. Come and hear the name with us." },
];

export function parseLook(v: unknown): number | undefined {
  const i = typeof v === "string" && /^\d$/.test(v) ? Number(v) : -1;
  return LOOKS[i] ? i : undefined;
}

/**
 * Shows a demo event with everything the Grand plan has, in another look if one is asked for.
 * Real events are returned untouched.
 */
export function applyLook(bundle: FullEventBundle, index?: number): FullEventBundle {
  if (!bundle.event.isDemo) return bundle;
  const own = index === undefined;
  const look = own ? LOOKS.find((l) => l.demo === bundle.event.slug) : LOOKS[index];
  if (!look) return bundle;
  const prayers = PRAYER_PRESETS.filter(
    (p) =>
      (p.occasions === "any" || p.occasions.includes(look.type)) &&
      (look.faith === "muslim" ? p.tradition === "Muslim" : look.faith === "christian" ? p.tradition === "Christian" : false)
  ).slice(0, 2);
  const mixed = ["Muslim", "Christian"].flatMap((t) => PRAYER_PRESETS.filter((p) => p.tradition === t && (p.occasions === "any" || p.occasions.includes(look.type))).slice(0, 1));
  const dressed: EventDesign = {
    tradition: look.faith,
    wallWord: look.faith === "muslim" ? "duas" : "prayers",
    prayers: look.faith === "mixed" ? mixed : prayers,
  };
  const design = own || index === 0 ? bundle.event.design ?? dressed : dressed;
  if (own) return { ...bundle, event: { ...bundle.event, planTier: "grand", enableWelcomeCurtain: true, design } };
  const event: EventRecord = {
    ...bundle.event,
    eventType: look.type,
    title: look.who,
    celebrantNames: look.who,
    subtitle: look.subtitle,
    hashtag: look.hashtag,
    primaryColor: look.a,
    secondaryColor: look.b,
    colorSwatches: bundle.event.colorSwatches.map((s, i) => ({ ...s, colorName: look.name.split(" and ")[i % 2], hex: i % 2 ? look.b : look.a })),
    prayerOrQuote: { ...bundle.event.prayerOrQuote, text: look.quote, source: look.who } as EventRecord["prayerOrQuote"],
    planTier: "grand",
    enableWelcomeCurtain: true,
    design,
  };
  return { ...bundle, event };
}

export interface Preview {
  template?: string;
  faith?: string;
  look?: number;
  /** Lets hosts see the page as it will be on the day, or after it. */
  when?: Moment;
  /** Playing inside the landing page: no sound, no focus, a guest who taps and scrolls. */
  embed?: boolean;
}

export async function readPreview(searchParams: Promise<Record<string, string | string[] | undefined>>): Promise<Preview> {
  const q = await searchParams;
  const one = (k: string) => (typeof q[k] === "string" ? (q[k] as string) : undefined);
  return { template: one("template"), faith: one("faith"), look: parseLook(one("look")), when: parseMoment(one("when")), embed: one("embed") === "1" };
}
