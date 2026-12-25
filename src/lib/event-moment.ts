import { EVENT_TIME_ZONE } from "./event-design";
import type { EventRecord, EventType, ScheduleItem } from "./types";

/** Where we are around the event: still coming, happening today, or gone by. */
export type Moment = "before" | "day" | "after";

export function parseMoment(v: unknown): Moment | undefined {
  return v === "before" || v === "day" || v === "after" ? v : undefined;
}

const dayOf = (t: number) => new Date(t).toLocaleDateString("en-CA", { timeZone: EVENT_TIME_ZONE });

/** The day runs from midnight in Lagos to 5am the next morning, because parties run late. */
export function momentOf(eventDate: string, now: number): Moment {
  const start = new Date(eventDate).getTime();
  if (Number.isNaN(start)) return "before";
  const day = dayOf(start);
  if (dayOf(now) === day || dayOf(now - 5 * 3600_000) === day) return "day";
  return now < start ? "before" : "after";
}

/** Leaves no doubt about whether the event is coming, happening or over. */
function momentTitle(event: EventRecord, moment: Moment): string {
  const name = event.celebrantNames.trim();
  const own = name.endsWith("s") ? `${name}’` : `${name}’s`;
  const what: Record<EventType, string> = {
    wedding: "our wedding",
    birthday: name ? `${own} birthday` : "the birthday",
    graduation: name ? `${own} graduation` : "the graduation",
    anniversary: "our anniversary",
    naming: "the naming ceremony",
    other: "our celebration",
  };
  const it = what[event.eventType] ?? what.other;
  if (moment === "before") return `You are invited to ${it}`;
  if (moment === "after") return `Thank you for coming to ${it}`;
  return event.eventType === "wedding" ? "Today is our wedding day" : `Today is ${it}`;
}

/** What the page says under the title when the hosts have not written their own words. */
export const MOMENT_WORDS: Record<EventType, Record<Moment, string>> = {
  wedding: {
    before: "We are about to begin a new life together, and we want you beside us when it starts. Save your seat, pick your outfit and come ready to celebrate.",
    day: "The day we prayed for is here. Come hungry, come happy, and keep us in your prayers as we say yes.",
    after: "You dressed up, you travelled, you prayed for us and you celebrated with us. We are married now, and you are part of how we will always remember it.",
  },
  birthday: {
    before: "Another year is almost here, and it will not feel complete without you. Save your seat and come ready to celebrate.",
    day: "The cake is waiting and so are we. Bring your joy, and come as early as you can.",
    after: "You came, you laughed and you made the day feel special. Thank you for every gift, every prayer and every photo.",
  },
  graduation: {
    before: "The long nights are nearly over. Come and share the moment all that hard work pays off.",
    day: "Years of reading end today. Come and make some noise when the name is called.",
    after: "The gown is back in its bag, but we still remember who came to cheer. Thank you for every prayer that led here.",
  },
  anniversary: {
    before: "The years went by fast. Come and help us celebrate every one of them.",
    day: "After all these years we would still choose each other. Come and celebrate that with us.",
    after: "You gave us one more beautiful memory to add to all the years. Thank you for sharing it with us.",
  },
  naming: {
    before: "Our little one is getting a name, and we want you there to hear it and pray with us.",
    day: "Come and be among the first to say our little one’s name, and to pray over it.",
    after: "The name has been given. Keep saying it, and keep our little one in your prayers.",
  },
  other: {
    before: "The day is almost here, and we have kept a place for you.",
    day: "The day is here. Come in, find your people and enjoy every moment.",
    after: "The day has passed, but we are still smiling because you were there.",
  },
};

/** Notes Eventic used to fill in by itself. They thank people for coming before anyone has come. */
const OLD_NOTES = [
  "Thank you for joining us to mark this day.",
  "Thank you for making the trip, praying with us, and sharing this Saturday with our families.",
];

/** The hosts' own words for each moment. Empty means Eventic's words are showing. */
export function ownWords(event: EventRecord): Record<Moment, string> {
  const note = event.prayerOrQuote;
  const before = note?.text?.trim() ?? "";
  return {
    before: OLD_NOTES.includes(before) ? "" : before,
    day: note?.day?.trim() ?? "",
    after: note?.after?.trim() ?? "",
  };
}

/** "3:15 PM" or "15:15" as minutes from midnight. */
export function minutesOf(label: string): number | null {
  const m = /^\s*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?/i.exec(label);
  if (!m || (!m[2] && !m[3])) return null;
  const h = Number(m[1]);
  if (h > 23) return null;
  return ((m[3] ? h % 12 : h) + (m[3]?.toLowerCase() === "pm" ? 12 : 0)) * 60 + Number(m[2] ?? 0);
}

/** What is on now and next. Only knows once the event day has really come. */
export function programmeNow(
  event: EventRecord,
  schedule: ScheduleItem[],
  now: number
): { now?: ScheduleItem; next?: ScheduleItem } {
  if (momentOf(event.eventDate, now) !== "day") return { next: schedule[0] };
  const [h, m] = new Date(now)
    .toLocaleTimeString("en-GB", { timeZone: EVENT_TIME_ZONE, hour: "2-digit", minute: "2-digit" })
    .split(":")
    .map(Number);
  const late = dayOf(now) !== dayOf(new Date(event.eventDate).getTime());
  const at = h * 60 + m + (late ? 1440 : 0);
  const timed = schedule.flatMap((item) => {
    const t = minutesOf(item.timeLabel);
    return t === null ? [] : [{ item, t }];
  });
  if (!timed.length) return { next: schedule[0] };
  timed.sort((a, b) => a.t - b.t);
  return { now: timed.filter((x) => x.t <= at).pop()?.item, next: timed.find((x) => x.t > at)?.item };
}

export function momentWords(event: EventRecord, moment: Moment): { title: string; text: string; from: string } {
  const own = ownWords(event)[moment];
  return {
    title: momentTitle(event, moment),
    text: own || (MOMENT_WORDS[event.eventType] ?? MOMENT_WORDS.other)[moment],
    // A source such as a verse belongs to the first message only
    from: (own && moment === "before" && event.prayerOrQuote?.source) || event.celebrantNames,
  };
}
