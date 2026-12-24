"use client";

import { useEffect, useState } from "react";
import type { WALL_COPY } from "@/lib/event-design";
import { momentWords, programmeNow, type Moment } from "@/lib/event-moment";
import type { FullEventBundle } from "@/lib/types";

interface Row {
  about: string;
  main: string;
  note?: string;
  colours?: string[];
  go?: { label: string; href?: string; onClick?: () => void };
}

const short = (s: string, n: number) => (s.length > n ? `${s.slice(0, s.lastIndexOf(" ", n))}…` : s);

/**
 * The section after the banner. An invitation with what to sort out before the day, a guide to what
 * is happening on the day, and a thank you once it is over.
 */
export function Welcome({
  bundle,
  moment,
  wall,
  date,
  time,
  seatsLeft,
  show,
  onCalendar,
  onGifts,
}: {
  bundle: FullEventBundle;
  moment: Moment;
  wall: (typeof WALL_COPY)[keyof typeof WALL_COPY];
  date: string;
  time: string;
  seatsLeft: number;
  show: Record<"seats" | "attire" | "directions" | "schedule" | "contacts" | "duas" | "gifts" | "cash", boolean>;
  onCalendar: () => void;
  onGifts: (panel: "wishlist" | "cash") => void;
}) {
  const { event } = bundle;
  const words = momentWords(event, moment);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const people = show.contacts ? event.contacts.filter((c) => c.phone?.trim()) : [];
  // Whoever is running the day knows best; otherwise the first person listed
  const contact = people.find((c) => /coordinat|plan|logistic|venue|parking|direction|usher/i.test(c.role ?? "")) ?? people[0];
  const call = contact && { label: `Call ${contact.phone}`, href: `tel:${contact.phone.replace(/[^\d+]/g, "")}` };
  const rows: Row[] = [];
  let button: { label: string; href: string; away?: boolean } | undefined;

  if (moment === "before") {
    if (show.seats && seatsLeft > 0) button = { label: "Book your seat", href: "#rsvp" };
    rows.push({
      about: "Save the date",
      main: date,
      note: `${time} at ${event.venueName}, ${event.city}`,
      go: { label: "Add it to your calendar", onClick: onCalendar },
    });
    if (show.seats) {
      rows.push(
        seatsLeft > 0
          ? { about: "Seats", main: `${seatsLeft.toLocaleString("en-NG")} ${seatsLeft === 1 ? "seat" : "seats"} left`, note: "Book early so we can plan your food and your table." }
          : { about: "Seats", main: "All seats are taken" }
      );
    }
    if (show.attire && event.dressCodeTitle) {
      rows.push({
        about: "What to wear",
        main: event.dressCodeTitle,
        colours: event.colorSwatches.slice(0, 5).map((c) => c.hex),
        go: { label: "See the colours", href: "#attire" },
      });
    }
  }

  if (moment === "day") {
    button =
      show.directions && event.mapUrl
        ? { label: "Get directions", href: event.mapUrl, away: true }
        : { label: "Find the venue", href: "#when" };
    const items = show.schedule ? bundle.schedule.filter((s) => !s.isHidden) : [];
    const on = programmeNow(event, items, now);
    const main = on.now ?? on.next;
    if (main) {
      rows.push({
        about: on.now ? "Happening now" : "First on the programme",
        main: main.title,
        note: on.now
          ? on.next
            ? `Next is ${on.next.title} at ${on.next.timeLabel}`
            : "The last part of the programme"
          : `Starts at ${main.timeLabel}`,
        go: { label: "See the full programme", href: "#programme" },
      });
    }
    rows.push({ about: "Where to come", main: event.venueName, note: event.venueAddress.toLowerCase().includes(event.city.toLowerCase()) ? event.venueAddress : `${event.venueAddress}, ${event.city}` });
    if (contact) {
      rows.push({ about: "Lost or running late?", main: contact.name, note: contact.role, go: call });
    }
  }

  if (moment === "after") {
    if (show.duas) button = { label: `Leave a ${wall.one}`, href: "#duas" };
    const kind = (show.duas ? bundle.duas ?? [] : []).filter((d) => !d.isHidden).sort((a, b) => b.ameenCount - a.ameenCount)[0];
    if (kind) {
      rows.push({
        about: `From ${kind.isAnonymous ? "a guest" : kind.guestName}`,
        main: `“${short(kind.message, 130)}”`,
        go: { label: "Read what guests wrote", href: "#duas" },
      });
    }
    if (show.gifts || show.cash) {
      rows.push({
        about: "Gifts",
        main: "You can still send one",
        note: "If you meant to and the day ran away from you, it is not too late.",
        go: show.gifts
          ? { label: "See the gift list", onClick: () => onGifts("wishlist") }
          : { label: "Send a contribution", onClick: () => onGifts("cash") },
      });
    }
    if (contact) {
      rows.push({ about: "Photos or something left behind?", main: contact.name, note: contact.role, go: call });
    }
  }

  return (
    <div className="ev-wrap ev-welcome" key={moment}>
      <div>
        <h2 data-headline>{words.title}</h2>
        <p className="ev-welcome-say">{words.text}</p>
        <p className="ev-welcome-from">{words.from}</p>
        {button && (
          <a href={button.href} className="ev-btn mk-press" {...(button.away ? { target: "_blank", rel: "noreferrer" } : {})}>
            {button.label}
          </a>
        )}
      </div>
      {rows.length > 0 && (
        <dl className="ev-panel">
          {rows.map((r) => (
            <div key={r.about}>
              <dt>{r.about}</dt>
              <dd>
                <b>{r.main}</b>
                {r.note && <p>{r.note}</p>}
                {r.colours && r.colours.length > 0 && (
                  <div className="ev-welcome-dots" aria-hidden="true">
                    {r.colours.map((c, i) => (
                      <span key={i} style={{ background: c }} />
                    ))}
                  </div>
                )}
                {r.go &&
                  (r.go.href ? (
                    <a href={r.go.href} className="ev-welcome-go">
                      {r.go.label}
                    </a>
                  ) : (
                    <button type="button" onClick={r.go.onClick} className="ev-welcome-go">
                      {r.go.label}
                    </button>
                  ))}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
