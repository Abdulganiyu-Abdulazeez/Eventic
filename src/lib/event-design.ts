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

/** A prayer guests can pick, read and count. */
export interface ReadyPrayer extends PrayerItem {
  title: string;
  /** How to say the original, in English letters. */
  say?: string;
}

export interface PrayerPreset extends ReadyPrayer {
  /** A reminder rather than a prayer: hosts can choose it, but it is never added for them. */
  verse?: boolean;
  tradition: "Muslim" | "Christian";
  occasions: EventType[] | "any";
}

export const PRAYER_PRESETS: PrayerPreset[] = [
  {
    id: "barakallah",
    title: "For blessing",
    say: "Barakallahu laka, wa baraka 'alayka, wa jama'a baynakuma fi khayr",
    tradition: "Muslim",
    occasions: ["wedding", "anniversary"],
    original: "بَارَكَ اللَّهُ لَكَ، وَبَارَكَ عَلَيْكَ، وَجَمَعَ بَيْنَكُمَا فِي خَيْرٍ",
    text: "May Allah bless you, shower His blessings upon you, and join you together in goodness.",
    source: "Sunan Abi Dawud 2130",
  },
  // Islamic weddings get five duas the Prophet himself made, each checked against its hadith
  {
    id: "muslim-2042",
    title: "For the hosts",
    say: "Allahumma barik lahum fi ma razaqtahum, waghfir lahum warhamhum",
    tradition: "Muslim",
    occasions: ["wedding"],
    original: "اللَّهُمَّ بَارِكْ لَهُمْ فِي مَا رَزَقْتَهُمْ، وَاغْفِرْ لَهُمْ، وَارْحَمْهُمْ",
    text: "O Allah, bless them in what You have provided for them, forgive them and have mercy on them.",
    source: "Sahih Muslim 2042",
  },
  {
    id: "muslim-2721",
    title: "For guidance and enough",
    say: "Allahumma inni as'alukal-huda wat-tuqa wal-'afafa wal-ghina",
    tradition: "Muslim",
    occasions: ["wedding"],
    original: "اللَّهُمَّ إِنِّي أَسْأَلُكَ الْهُدَى وَالتُّقَى وَالْعَفَافَ وَالْغِنَى",
    text: "O Allah, I ask You for guidance, for piety, for purity, and for enough that I need no one but You.",
    source: "Sahih Muslim 2721",
  },
  {
    id: "muslim-2655",
    title: "For hearts that obey Allah",
    say: "Allahumma musarrifal-qulubi sarrif qulubana 'ala ta'atik",
    tradition: "Muslim",
    occasions: ["wedding"],
    original: "اللَّهُمَّ مُصَرِّفَ الْقُلُوبِ صَرِّفْ قُلُوبَنَا عَلَى طَاعَتِكَ",
    text: "O Allah, Turner of hearts, turn our hearts to obeying You.",
    source: "Sahih Muslim 2655",
  },
  {
    id: "bukhari-4522",
    title: "For good in both worlds",
    say: "Allahumma Rabbana atina fid-dunya hasanatan wa fil-akhirati hasanatan wa qina 'adhaban-nar",
    tradition: "Muslim",
    occasions: ["wedding"],
    original:
      "اللَّهُمَّ رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً، وَفِي الْآخِرَةِ حَسَنَةً، وَقِنَا عَذَابَ النَّارِ",
    text: "O Allah, our Lord, give us good in this world and good in the Hereafter, and protect us from the punishment of the Fire.",
    source: "Sahih al-Bukhari 4522",
  },
  {
    id: "quran-25-74",
    title: "For a happy family",
    say: "Rabbana hab lana min azwajina wa dhurriyyatina qurrata a'yun, waj'alna lil-muttaqina imama",
    tradition: "Muslim",
    occasions: ["wedding", "anniversary", "naming"],
    original:
      "رَبَّنَا هَبْ لَنَا مِنْ أَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ أَعْيُنٍ وَاجْعَلْنَا لِلْمُتَّقِينَ إِمَامًا",
    text: "Our Lord, grant us spouses and children who are the comfort of our eyes, and make us an example for the righteous.",
    source: "Qur'an 25:74",
  },
  {
    id: "quran-30-21",
    title: "Love and mercy",
    say: "Wa ja'ala baynakum mawaddatan wa rahmah",
    verse: true,
    tradition: "Muslim",
    occasions: ["wedding", "anniversary"],
    original: "وَجَعَلَ بَيْنَكُم مَّوَدَّةً وَرَحْمَةً",
    text: "And He placed between you love and mercy.",
    source: "Qur'an 30:21",
  },
  {
    id: "quran-14-40",
    title: "For children who pray",
    say: "Rabbij'alni muqimas-salati wa min dhurriyyati, Rabbana wa taqabbal du'a",
    tradition: "Muslim",
    occasions: ["naming"],
    original:
      "رَبِّ اجْعَلْنِي مُقِيمَ الصَّلَاةِ وَمِن ذُرِّيَّتِي رَبَّنَا وَتَقَبَّلْ دُعَاءِ",
    text: "My Lord, make me one who keeps up prayer, and my children too. Our Lord, accept my dua.",
    source: "Qur'an 14:40",
  },
  {
    id: "quran-20-114",
    title: "For knowledge",
    say: "Rabbi zidni 'ilma",
    tradition: "Muslim",
    occasions: ["graduation"],
    original: "رَّبِّ زِدْنِي عِلْمًا",
    text: "My Lord, increase me in knowledge.",
    source: "Qur'an 20:114",
  },
  {
    id: "quran-2-201",
    title: "For good in both worlds",
    say: "Rabbana atina fid-dunya hasanatan wa fil-akhirati hasanatan wa qina 'adhaban-nar",
    tradition: "Muslim",
    occasions: "any",
    original:
      "رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ",
    text: "Our Lord, give us good in this world and good in the Hereafter, and protect us from the punishment of the Fire.",
    source: "Qur'an 2:201",
  },
  {
    id: "numbers-6",
    title: "The blessing",
    tradition: "Christian",
    occasions: "any",
    text: "The LORD bless thee, and keep thee: The LORD make his face shine upon thee, and be gracious unto thee.",
    source: "Numbers 6:24-25",
  },
  {
    id: "colossians-3",
    title: "Love above all",
    verse: true,
    tradition: "Christian",
    occasions: ["wedding", "anniversary"],
    text: "And above all these things put on charity, which is the bond of perfectness.",
    source: "Colossians 3:14",
  },
  {
    id: "psalm-127",
    title: "Children, a gift",
    verse: true,
    tradition: "Christian",
    occasions: ["naming"],
    text: "Lo, children are an heritage of the LORD: and the fruit of the womb is his reward.",
    source: "Psalm 127:3",
  },
  {
    id: "psalm-118",
    title: "For today",
    tradition: "Christian",
    occasions: ["birthday", "other", "wedding"],
    text: "This is the day which the LORD hath made; we will rejoice and be glad in it.",
    source: "Psalm 118:24",
  },
  {
    id: "proverbs-16",
    title: "For the work ahead",
    verse: true,
    tradition: "Christian",
    occasions: ["graduation"],
    text: "Commit thy works unto the LORD, and thy thoughts shall be established.",
    source: "Proverbs 16:3",
  },
  {
    id: "quran-3-38",
    title: "For good children",
    say: "Rabbi hab li min ladunka dhurriyyatan tayyibah, innaka sami'ud-du'a",
    tradition: "Muslim",
    occasions: ["naming"],
    original: "رَبِّ هَبْ لِي مِنْ لَدُنْكَ ذُرِّيَّةً طَيِّبَةً ۖ إِنَّكَ سَمِيعُ الدُّعَاءِ",
    text: "My Lord, grant me good children from Yourself. You are the One who hears every dua.",
    source: "Qur'an 3:38",
  },
  {
    id: "quran-20-25",
    title: "For ease",
    say: "Rabbish-rah li sadri wa yassir li amri",
    tradition: "Muslim",
    occasions: ["graduation"],
    original: "رَبِّ اشْرَحْ لِي صَدْرِي وَيَسِّرْ لِي أَمْرِي",
    text: "My Lord, open my heart for me, and make my task easy for me.",
    source: "Qur'an 20:25-26",
  },
  {
    id: "quran-46-15",
    title: "For a thankful heart",
    say: "Rabbi awzi'ni an ashkura ni'matakal-lati an'amta 'alayya wa 'ala walidayya, wa an a'mala salihan tardah",
    tradition: "Muslim",
    occasions: ["birthday", "graduation", "anniversary", "other"],
    original: "رَبِّ أَوْزِعْنِي أَنْ أَشْكُرَ نِعْمَتَكَ الَّتِي أَنْعَمْتَ عَلَيَّ وَعَلَىٰ وَالِدَيَّ وَأَنْ أَعْمَلَ صَالِحًا تَرْضَاهُ",
    text: "My Lord, help me to be thankful for the favour You have given me and my parents, and to do good that pleases You.",
    source: "Qur'an 46:15",
  },
  {
    id: "quran-3-8",
    title: "For firm hearts",
    say: "Rabbana la tuzigh qulubana ba'da idh hadaytana wa hab lana min ladunka rahmah, innaka antal-Wahhab",
    tradition: "Muslim",
    occasions: "any",
    original: "رَبَّنَا لَا تُزِغْ قُلُوبَنَا بَعْدَ إِذْ هَدَيْتَنَا وَهَبْ لَنَا مِنْ لَدُنْكَ رَحْمَةً ۚ إِنَّكَ أَنْتَ الْوَهَّابُ",
    text: "Our Lord, do not let our hearts turn away after You have guided us, and grant us mercy from Yourself. You are the Giver.",
    source: "Qur'an 3:8",
  },
  {
    id: "quran-18-10",
    title: "For mercy and guidance",
    say: "Rabbana atina min ladunka rahmatan wa hayyi' lana min amrina rashada",
    tradition: "Muslim",
    occasions: "any",
    original: "رَبَّنَا آتِنَا مِنْ لَدُنْكَ رَحْمَةً وَهَيِّئْ لَنَا مِنْ أَمْرِنَا رَشَدًا",
    text: "Our Lord, grant us mercy from Yourself, and guide us well through our affair.",
    source: "Qur'an 18:10",
  },
  {
    id: "quran-14-41",
    title: "For our parents",
    say: "Rabbanaghfir li wa li-walidayya wa lil-mu'minina yawma yaqumul-hisab",
    tradition: "Muslim",
    occasions: "any",
    original: "رَبَّنَا اغْفِرْ لِي وَلِوَالِدَيَّ وَلِلْمُؤْمِنِينَ يَوْمَ يَقُومُ الْحِسَابُ",
    text: "Our Lord, forgive me, my parents and the believers on the Day the account is taken.",
    source: "Qur'an 14:41",
  },
  {
    id: "psalm-20",
    title: "For your heart's desire",
    tradition: "Christian",
    occasions: ["graduation", "birthday"],
    text: "Grant thee according to thine own heart, and fulfil all thy counsel.",
    source: "Psalm 20:4",
  },
  {
    id: "psalm-90",
    title: "For the work of our hands",
    tradition: "Christian",
    occasions: "any",
    text: "And let the beauty of the LORD our God be upon us: and establish thou the work of our hands upon us; yea, the work of our hands establish thou it.",
    source: "Psalm 90:17",
  },
  {
    id: "john3-1",
    title: "For health",
    tradition: "Christian",
    occasions: "any",
    text: "Beloved, I wish above all things that thou mayest prosper and be in health, even as thy soul prospereth.",
    source: "3 John 1:2",
  },
  {
    id: "romans-15",
    title: "For joy and peace",
    tradition: "Christian",
    occasions: "any",
    text: "Now the God of hope fill you with all joy and peace in believing, that ye may abound in hope, through the power of the Holy Ghost.",
    source: "Romans 15:13",
  },
  {
    id: "psalm-121",
    title: "For protection",
    tradition: "Christian",
    occasions: "any",
    text: "The LORD shall preserve thy going out and thy coming in from this time forth, and even for evermore.",
    source: "Psalm 121:8",
  },
];

/** For hosts who chose no faith style. Eventic's own words, so no source is claimed. */
const BLESSINGS: ReadyPrayer[] = [
  { id: "bless-joy", title: "For joy", text: "May this joy grow, and never shrink." },
  { id: "bless-home", title: "For the home", text: "May your home never lack food, laughter or good company." },
  { id: "bless-health", title: "For good health", text: "May good health walk with you all the days of your life." },
  { id: "bless-doors", title: "For open doors", text: "May every good door open for you at the right time." },
  { id: "bless-people", title: "For your people", text: "May the people who love you today be beside you for many years." },
];

const READY_COUNT = 5;

/**
 * What guests find on the page to read and recite: the hosts' own choices first, then known ones
 * for this kind of event until there are five. Closing the wall leaves only the hosts' choices.
 */
export function readyPrayers(design: ResolvedDesign, eventType: EventType): ReadyPrayer[] {
  const own = design.prayers.map((p): ReadyPrayer => {
    const known = PRAYER_PRESETS.find((x) => x.id === p.id);
    return {
      ...p,
      title: known?.title || p.source || p.text.split(/\s+/).slice(0, 5).join(" ") || "From the family",
      say: known && known.original === p.original ? known.say : undefined,
    };
  });
  if (!design.enableDuas) return own;
  const from = (faith: PrayerPreset["tradition"]) => {
    const fits = PRAYER_PRESETS.filter((p) => p.tradition === faith && !p.verse);
    return [
      ...fits.filter((p) => p.occasions !== "any" && p.occasions.includes(eventType)),
      ...fits.filter((p) => p.occasions === "any"),
    ];
  };
  const muslim = from("Muslim");
  const christian = from("Christian");
  const pool: ReadyPrayer[] =
    design.tradition === "mixed"
      ? muslim.flatMap((p, i) => (christian[i] ? [p, christian[i]] : [p]))
      : design.tradition === "christian"
      ? christian
      : design.tradition === "muslim" || design.wallWord === "duas"
      ? muslim
      : BLESSINGS;
  const more = pool.filter((p) => !own.some((x) => x.id === p.id));
  return [...own, ...more.slice(0, Math.max(0, READY_COUNT - own.length))];
}

/** Whether a count may be kept against this id for this event. */
export function isKnownPrayer(event: EventRecord, id: string): boolean {
  return [...PRAYER_PRESETS, ...BLESSINGS, ...(event.design?.prayers ?? [])].some((p) => p.id === id);
}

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
