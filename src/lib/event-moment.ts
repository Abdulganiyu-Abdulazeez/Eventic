import { EVENT_TIME_ZONE } from "./event-design";
import type { EventRecord, EventType } from "./types";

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

/** What the page says when the hosts have not written their own words. */
export const MOMENT_WORDS: Record<EventType, Record<Moment, string>> = {
  wedding: {
    before: "Soon we begin a new life together, and we want you beside us when it starts.",
    day: "Today we say yes. Come hungry, come ready to dance, and keep us in your prayers.",
    after: "We are married! We will be telling stories about this day, and about you, for years.",
  },
  birthday: {
    before: "Another year is almost here, and it will not feel complete without you.",
    day: "Today we celebrate life. Bring your joy, the cake is waiting.",
    after: "The cake is finished but the joy is not. You made this birthday one to remember.",
  },
  graduation: {
    before: "The long nights are nearly over. Come and share the moment it all pays off.",
    day: "Today the hard work gets its applause. Come and make some noise.",
    after: "The gown is back in its bag. What stays is the memory of everyone who came to cheer.",
  },
  anniversary: {
    before: "The years went by fast. Come and help us celebrate every one of them.",
    day: "Today we celebrate all the years, and we would still choose each other.",
    after: "One more beautiful memory to add to all the years. We loved sharing it with you.",
  },
  naming: {
    before: "A new name is coming, and we want you there to hear it.",
    day: "Today our little one gets a name. Come and be among the first to say it.",
    after: "The name has been given. Keep saying it, and keep our little one in your prayers.",
  },
  other: {
    before: "The day is almost here, and we have kept a place for you.",
    day: "Today is the day. Come in, find your people and enjoy every moment.",
    after: "The day has passed, but we are still smiling because of you.",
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

export function momentWords(event: EventRecord, moment: Moment): { text: string; from: string } {
  const own = ownWords(event)[moment];
  return {
    text: own || (MOMENT_WORDS[event.eventType] ?? MOMENT_WORDS.other)[moment],
    // A source such as a verse belongs to the first message only
    from: (own && moment === "before" && event.prayerOrQuote?.source) || event.celebrantNames,
  };
}
