import type { EventRecord, EventType } from "./types";

export type TemplateId = "velvet" | "loom" | "mihrab" | "garden" | "carnival";

/** Whose celebration it is. Only Muslim events get domes, stars and lanterns. */
export type Tradition = "general" | "christian" | "muslim" | "mixed";

export const TRADITIONS: Array<{ id: Tradition; label: string; hint: string }> = [
  { id: "general", label: "General", hint: "No faith style. Suits any celebration." },
  { id: "christian", label: "Christian", hint: "Prayers, and a Portrait design with a picture frame. No domes." },
  { id: "muslim", label: "Muslim", hint: "Duas, and a Mihrab design with domes and lanterns." },
  { id: "mixed", label: "Mixed", hint: "Prayers from both sides, in the Portrait frame. No domes." },
];

export function parseTradition(v: unknown): Tradition | undefined {
  return TRADITIONS.find((t) => t.id === v)?.id;
}

export interface PrayerItem {
  id: string;
  /** Original wording in any script, e.g. Arabic. */
  original?: string;
  /** Meaning, or the full text when there is no original script. */
  text: string;
  source?: string;
}

/** The text flyer that stands in for a photo. Empty fields fill themselves from the event. */
export interface EventFlyer {
  /** What the big words are when the host has not typed their own. */
  style?: FlyerStyle;
  look?: number;
  top?: string;
  main?: string;
  foot?: string;
}

export type FlyerStyle = "initials" | "names" | "date" | "words";

export type WallWord = "duas" | "prayers" | "blessings";

export interface EventDesign {
  template?: TemplateId;
  tradition?: Tradition;
  /** What guests are asked to leave: duas, prayers or blessings. */
  wallWord?: WallWord;
  enableDuas?: boolean;
  /** Prayers the hosts put on the page themselves. */
  prayers?: PrayerItem[];
  flyer?: EventFlyer;
  /** Which one guests see. Only matters once the host has added a picture. */
  mainPicture?: "flyer" | "photo";
  /** "whole" shows a designed flyer uncropped, "fill" crops a photo to the frame. */
  photoFit?: "fill" | "whole";
  /** Links this event used before, set by the server so invitations already sent keep working. */
  oldSlugs?: string[];
}

export interface ResolvedDesign extends Required<Omit<EventDesign, "oldSlugs">> {
  template: TemplateId;
}

export interface TemplateMeta {
  id: TemplateId;
  name: string;
  summary: string;
  suits: string;
  fontsHref: string;
}

const gf = (families: string) =>
  `https://fonts.googleapis.com/css2?${families}&display=swap`;

export const TEMPLATES: TemplateMeta[] = [
  {
    id: "velvet",
    name: "Velvet",
    summary: "Heavy velvet curtains draw back on a full-screen flyer. The programme plays out in acts, sideways.",
    suits: "Weddings, receptions, black tie",
    fontsHref: gf(
      "family=Bodoni+Moda:ital,opsz,wght@0,6..96,400..700;1,6..96,400..700&family=Hanken+Grotesk:wght@400..800"
    ),
  },
  {
    id: "loom",
    name: "Loom",
    summary: "Aso-oke strips weave themselves in your two colours and stay beside the page as guests scroll.",
    suits: "Traditional engagements, graduations, owambe",
    fontsHref: gf(
      "family=Anybody:wdth,wght@50..150,300..900&family=Hanken+Grotesk:wght@400..800"
    ),
  },
  {
    id: "mihrab",
    name: "Mihrab",
    summary: "Carved doors open into an arch. Star geometry draws itself, and duas come first.",
    suits: "Nikkah, walimah, aqiqah",
    fontsHref: gf(
      "family=El+Messiri:wght@400..700&family=Marcellus&family=Alegreya+Sans:wght@400;500;700;800"
    ),
  },
  {
    id: "garden",
    name: "Moonlit Garden",
    summary: "The moon opens over an oval frame while vines grow down the whole page.",
    suits: "Naming ceremonies, anniversaries, garden weddings",
    fontsHref: gf(
      "family=Cormorant+Upright:wght@400;500;600;700&family=Alegreya+Sans:wght@400;500;700;800"
    ),
  },
  {
    id: "carnival",
    name: "Carnival",
    summary: "Huge running names, bunting, confetti and a stack of party cards.",
    suits: "Birthdays, graduations, send-forths",
    fontsHref: gf("family=Bagel+Fat+One&family=Rubik:wght@400..800"),
  },
];

/** The same layout for everyone else: a picture frame where the dome would be. */
const PORTRAIT: TemplateMeta = {
  ...TEMPLATES.find((t) => t.id === "mihrab")!,
  name: "Portrait",
  summary: "Panelled doors open onto a framed portrait, with olive branches and the date on either side.",
  suits: "Church weddings, white weddings, family days",
};

/** Naskh face used only for Arabic duas. */
export const ARABIC_FONT_HREF = gf("family=Amiri:wght@400;700");

const TEMPLATE_IDS = new Set<string>(TEMPLATES.map((t) => t.id));

export function isTemplateId(v: unknown): v is TemplateId {
  return typeof v === "string" && TEMPLATE_IDS.has(v);
}

/** The five designs, named and described for this kind of event. */
export function templatesFor(tradition: Tradition): TemplateMeta[] {
  return tradition === "muslim" ? TEMPLATES : TEMPLATES.map((t) => (t.id === "mihrab" ? PORTRAIT : t));
}

export function getTemplate(id: TemplateId, tradition: Tradition): TemplateMeta {
  if (id === "mihrab" && tradition !== "muslim") return PORTRAIT;
  return TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0];
}

export function defaultTemplateFor(eventType: EventType, tradition: Tradition): TemplateId {
  if (tradition === "muslim" && (eventType === "wedding" || eventType === "naming")) return "mihrab";
  switch (eventType) {
    case "birthday":
      return "carnival";
    case "graduation":
      return "loom";
    case "anniversary":
    case "naming":
      return "garden";
    default:
      return "velvet";
  }
}

export const WALL_COPY: Record<
  WallWord,
  { title: string; one: string; many: string; tap: string }
> = {
  duas: { title: "Duas", one: "dua", many: "duas", tap: "Ameen" },
  prayers: { title: "Prayers", one: "prayer", many: "prayers", tap: "Amen" },
  blessings: { title: "Blessings", one: "blessing", many: "blessings", tap: "Amen" },
};

export interface PrayerPreset extends PrayerItem {
  tradition: "Muslim" | "Christian";
  occasions: EventType[] | "any";
}

export const PRAYER_PRESETS: PrayerPreset[] = [
  {
    id: "barakallah",
    tradition: "Muslim",
    occasions: ["wedding", "anniversary"],
    original: "بَارَكَ اللَّهُ لَكَ، وَبَارَكَ عَلَيْكَ، وَجَمَعَ بَيْنَكُمَا فِي خَيْرٍ",
    text: "May Allah bless you, shower His blessings upon you, and join you together in goodness.",
    source: "Sunan Abi Dawud 2130",
  },
  {
    id: "quran-25-74",
    tradition: "Muslim",
    occasions: ["wedding", "anniversary", "naming"],
    original:
      "رَبَّنَا هَبْ لَنَا مِنْ أَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ أَعْيُنٍ وَاجْعَلْنَا لِلْمُتَّقِينَ إِمَامًا",
    text: "Our Lord, grant us spouses and children who are the comfort of our eyes, and make us an example for the righteous.",
    source: "Qur'an 25:74",
  },
  {
    id: "quran-30-21",
    tradition: "Muslim",
    occasions: ["wedding", "anniversary"],
    original: "وَجَعَلَ بَيْنَكُم مَّوَدَّةً وَرَحْمَةً",
    text: "And He placed between you love and mercy.",
    source: "Qur'an 30:21",
  },
  {
    id: "quran-14-40",
    tradition: "Muslim",
    occasions: ["naming"],
    original:
      "رَبِّ اجْعَلْنِي مُقِيمَ الصَّلَاةِ وَمِن ذُرِّيَّتِي رَبَّنَا وَتَقَبَّلْ دُعَاءِ",
    text: "My Lord, make me one who keeps up prayer, and my children too. Our Lord, accept my dua.",
    source: "Qur'an 14:40",
  },
  {
    id: "quran-20-114",
    tradition: "Muslim",
    occasions: ["graduation"],
    original: "رَّبِّ زِدْنِي عِلْمًا",
    text: "My Lord, increase me in knowledge.",
    source: "Qur'an 20:114",
  },
  {
    id: "quran-2-201",
    tradition: "Muslim",
    occasions: "any",
    original:
      "رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ",
    text: "Our Lord, give us good in this world and good in the Hereafter, and protect us from the punishment of the Fire.",
    source: "Qur'an 2:201",
  },
  {
    id: "numbers-6",
    tradition: "Christian",
    occasions: "any",
    text: "The LORD bless thee, and keep thee: The LORD make his face shine upon thee, and be gracious unto thee.",
    source: "Numbers 6:24-25",
  },
  {
    id: "colossians-3",
    tradition: "Christian",
    occasions: ["wedding", "anniversary"],
    text: "And above all these things put on charity, which is the bond of perfectness.",
    source: "Colossians 3:14",
  },
  {
    id: "psalm-127",
    tradition: "Christian",
    occasions: ["naming"],
    text: "Lo, children are an heritage of the LORD: and the fruit of the womb is his reward.",
    source: "Psalm 127:3",
  },
  {
    id: "psalm-118",
    tradition: "Christian",
    occasions: ["birthday", "other", "wedding"],
    text: "This is the day which the LORD hath made; we will rejoice and be glad in it.",
    source: "Psalm 118:24",
  },
  {
    id: "proverbs-16",
    tradition: "Christian",
    occasions: ["graduation"],
    text: "Commit thy works unto the LORD, and thy thoughts shall be established.",
    source: "Proverbs 16:3",
  },
];

/** Designs for the two public demos, so they look complete without any saved design. */
const DEMO_DESIGNS: Record<string, EventDesign> = {
  "amara-and-tunde-2026": {
    template: "velvet",
    tradition: "mixed",
    wallWord: "prayers",
    prayers: [
      PRAYER_PRESETS.find((p) => p.id === "barakallah")!,
      PRAYER_PRESETS.find((p) => p.id === "numbers-6")!,
    ],
  },
  "zainab-at-30": {
    template: "carnival",
    tradition: "muslim",
    wallWord: "duas",
    prayers: [PRAYER_PRESETS.find((p) => p.id === "quran-2-201")!],
  },
};

export function resolveDesign(
  event: EventRecord,
  override?: string | null,
  traditionOverride?: Tradition | null
): ResolvedDesign {
  const saved: EventDesign =
    event.design ?? (event.isDemo ? DEMO_DESIGNS[event.slug] : undefined) ?? {};
  // Hosts who chose Mihrab before this question existed chose its domes
  const tradition =
    traditionOverride ?? saved.tradition ?? (saved.template === "mihrab" ? "muslim" : "general");
  return {
    template: isTemplateId(override)
      ? override
      : saved.template ?? defaultTemplateFor(event.eventType, tradition),
    tradition,
    wallWord: saved.wallWord ?? (tradition === "muslim" ? "duas" : "prayers"),
    enableDuas: saved.enableDuas !== false,
    prayers: saved.prayers ?? [],
    flyer: saved.flyer ?? {},
    mainPicture: saved.mainPicture ?? "photo",
    photoFit: saved.photoFit ?? "fill",
  };
}

/** Stock photos Eventic used to add by itself. Nobody chose them, so they count as no picture. */
const AUTO_STOCK = [
  "1519741497674-611481863552",
  "1530103862676-de8c9debad1d",
  "1519167758481-83f550bb49b3",
  "1514933651103-005eec06c04b",
  "1549465220-1a8b9238cd48",
  "1513885535751-8b9238bd345a",
  "1558769132-cb1aea458c5e",
  // Western suit and dress that stood in for agbada and ankara
  "1507679799987-c73779587ccf",
  "1595777457583-95e059d581b8",
];

export function realImage(url?: string): string | undefined {
  return url && !AUTO_STOCK.some((id) => url.includes(id)) ? url : undefined;
}

/** The host's own main picture, or nothing when the text flyer should show. */
export function resolveHero(event: EventRecord): { url: string; fit: "fill" | "whole" } | undefined {
  const url = realImage(event.heroImageUrl);
  if (!url || event.design?.mainPicture === "flyer") return undefined;
  return { url, fit: event.design?.photoFit ?? "fill" };
}

export function splitNames(names: string): string[] {
  const parts = names.split(/\s*(?:&|\+|\band\b)\s*/i).map((x) => x.trim()).filter(Boolean);
  return parts.length === 2 ? parts : [names.trim()];
}

const FLYER_WORDS: Record<EventType, string[]> = {
  wedding: ["Two families, one joy", "By the grace of God", "Come and celebrate with us"],
  birthday: ["Another year, big thanks", "Come and dance", "Cake is waiting"],
  graduation: ["The books are closed", "We made it", "Call me a graduate"],
  anniversary: ["Still choosing us", "All these years", "Love that stayed"],
  naming: ["Come and hear the name", "A child is here", "Our gift has come"],
  other: ["Come and celebrate with us", "You are invited", "Save your dancing shoes"],
};
const FLYER_TOP: Record<EventType, string> = {
  wedding: "The wedding of",
  birthday: "The birthday of",
  graduation: "The graduation of",
  anniversary: "The anniversary of",
  naming: "The naming ceremony of",
  other: "You are invited by",
};
export const FLYER_STYLES: FlyerStyle[] = ["initials", "date", "words", "names"];

/** Events are shown in Lagos time everywhere, whatever the server or guest's own zone. */
export const EVENT_TIME_ZONE = "Africa/Lagos";

/** Fills in a flyer from the event, so no two hosts start with the same one. */
export function resolveFlyer(event: EventRecord, draft?: EventFlyer, template?: TemplateId) {
  const f = draft ?? event.design?.flyer ?? {};
  const seed = [...(event.id + event.celebrantNames)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  // Names already sit beside the picture, so they are never the automatic choice.
  // Mihrab and Carnival also print the date next to it.
  const t = template ?? resolveDesign(event).template;
  const choices: FlyerStyle[] = t === "mihrab" || t === "carnival" ? ["initials", "words"] : ["initials", "date", "words"];
  const style = f.style ?? choices[seed % choices.length];
  const look = f.look ?? (seed >>> 4) % 4;
  const names = splitNames(event.celebrantNames);
  const d = new Date(event.eventDate);
  const fmt = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString("en-NG", { timeZone: EVENT_TIME_ZONE, ...o });
  const full = fmt({ day: "numeric", month: "long", year: "numeric" });
  const words = FLYER_WORDS[event.eventType] ?? FLYER_WORDS.other;
  const initial = (x: string) => [...x.replace(/^(?:dr|mr|mrs|miss|ms|chief|alhaji|alhaja|prof|baby)\.?\s+/i, "")][0]?.toUpperCase() ?? "";
  const auto = {
    initials: {
      top: FLYER_TOP[event.eventType] ?? FLYER_TOP.other,
      main: names.length === 2 ? names.map(initial).join(" & ") : names[0].split(/\s+/).slice(0, 2).map(initial).join(""),
      foot: full,
    },
    names: { top: FLYER_TOP[event.eventType] ?? FLYER_TOP.other, main: names.join("\n& "), foot: full },
    date: { top: fmt({ weekday: "long" }), main: fmt({ day: "numeric" }), foot: fmt({ month: "long", year: "numeric" }) },
    words: { top: undefined, main: words[seed % words.length], foot: full },
  }[style];
  return { style, look, top: f.top || auto.top, main: f.main || auto.main, foot: f.foot || auto.foot, auto };
}

const clip = (v: unknown, max: number) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

export function isSafeImageUrl(v: string): boolean {
  return /^https:\/\/[^\s"'()<>\\]+$/.test(v) || /^\/uploads\/[\w.-]+$/.test(v);
}

/** Validates a design sent by a client before it is stored. */
export function sanitizeDesign(input: unknown): EventDesign {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const out: EventDesign = {};
  if (isTemplateId(raw.template)) out.template = raw.template;
  out.tradition = parseTradition(raw.tradition);
  if (raw.wallWord === "duas" || raw.wallWord === "prayers" || raw.wallWord === "blessings") {
    out.wallWord = raw.wallWord;
  }
  if (typeof raw.enableDuas === "boolean") out.enableDuas = raw.enableDuas;
  if (Array.isArray(raw.prayers)) {
    out.prayers = raw.prayers
      .slice(0, 6)
      .map((p: Record<string, unknown>, i) => ({
        id: clip(p?.id, 40) || `prayer-${i}`,
        original: clip(p?.original, 500) || undefined,
        text: clip(p?.text, 600),
        source: clip(p?.source, 120) || undefined,
      }))
      .filter((p) => p.text || p.original);
  }
  if (raw.mainPicture === "flyer" || raw.mainPicture === "photo") out.mainPicture = raw.mainPicture;
  if (raw.photoFit === "fill" || raw.photoFit === "whole") out.photoFit = raw.photoFit;
  if (raw.flyer && typeof raw.flyer === "object") {
    const f = raw.flyer as Record<string, unknown>;
    out.flyer = {
      style: FLYER_STYLES.includes(f.style as FlyerStyle) ? (f.style as FlyerStyle) : undefined,
      look: typeof f.look === "number" && [0, 1, 2, 3].includes(f.look) ? f.look : undefined,
      top: clip(f.top, 60) || undefined,
      main: clip(f.main, 90) || undefined,
      foot: clip(f.foot, 60) || undefined,
    };
  }
  return out;
}

/** RSVP groups that make sense for the kind of event. */
export function guestGroupsFor(eventType: EventType): string[] {
  if (eventType === "wedding") {
    return ["Bride's Family", "Groom's Family", "Friends", "Colleagues", "General Guest"];
  }
  if (eventType === "graduation") {
    return ["Family", "Classmates", "Friends", "Colleagues", "General Guest"];
  }
  return ["Family", "Friends", "Colleagues", "General Guest"];
}
