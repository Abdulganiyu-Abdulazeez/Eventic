"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Gift, Ticket } from "lucide-react";
import type { EventRecord } from "@/lib/types";
import { EVENT_TIME_ZONE, splitNames, type TemplateId } from "@/lib/event-design";
import type { Moment } from "@/lib/event-moment";
import { Curtain } from "./Curtain";
import { MainPicture, type FlyerShape } from "./Flyer";
import { Magnetic, VelocityTilt } from "@/components/motion/kit";
import { Bunting, Burst, FrameDefs, FrameLines, FramePattern, Lantern, Sprig, Vine, Weave } from "./ornaments";

export function Countdown({ targetIso, moment }: { targetIso: string; moment: Moment }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const diff = now === null ? null : new Date(targetIso).getTime() - now;
  if (moment === "after") return <p className="ev-today">What a day it was</p>;
  // Early on the day it still counts down the last hours
  if (moment === "day" && (diff === null || diff <= 0 || diff > 86_400_000)) return <p className="ev-today">Today is the day</p>;
  const s = diff === null ? null : Math.floor(diff / 1000);
  const cells: Array<[string, number | null]> = [
    ["days", s === null ? null : Math.floor(s / 86400)],
    ["hours", s === null ? null : Math.floor(s / 3600) % 24],
    ["minutes", s === null ? null : Math.floor(s / 60) % 60],
    ["seconds", s === null ? null : s % 60],
  ];
  return (
    <div className="ev-count" role="timer" aria-label="Time until the event">
      {cells.map(([label, v]) => (
        <div key={label}>
          <span className="ev-count-n">
            <span key={v ?? "x"} className="ev-tick">
              {v === null ? "--" : String(v).padStart(2, "0")}
            </span>
          </span>
          <span className="ev-count-l">{label}</span>
        </div>
      ))}
    </div>
  );
}

export function EventHero({
  event,
  template,
  moment,
  showRsvp,
  showGifts,
  onGifts,
  sideNav,
}: {
  event: EventRecord;
  template: TemplateId;
  moment: Moment;
  showRsvp: boolean;
  showGifts: boolean;
  onGifts: () => void;
  sideNav?: ReactNode;
}) {
  const hung = useRef({ open: 1 });
  const names = splitNames(event.celebrantNames);
  const longest = Math.max(...names.map((x) => x.length), 4);
  const d = new Date(event.eventDate);
  const fmt = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString("en-NG", { timeZone: EVENT_TIME_ZONE, ...o });
  const weekday = fmt({ weekday: "long" });
  const day = fmt({ day: "numeric" });
  const month = fmt({ month: "long" });
  const year = fmt({ year: "numeric" });
  const time = d.toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: EVENT_TIME_ZONE });
  const vars = { "--n": longest } as CSSProperties;

  const actions = (
    <div className="ev-hero-actions" data-hero-in>
      {showRsvp && (
        <Magnetic>
          <a href="#rsvp" className="ev-btn mk-press">
            <span className="mag-label">
              <Ticket className="h-[18px] w-[18px]" />
              Book your seat
            </span>
          </a>
        </Magnetic>
      )}
      {showGifts && (
        <Magnetic>
          <button type="button" onClick={onGifts} className="ev-btn ev-btn-ghost mk-press">
            <span className="mag-label">
              <Gift className="h-[18px] w-[18px]" />
              Give a gift
            </span>
          </button>
        </Magnetic>
      )}
    </div>
  );
  const picture = (shape: FlyerShape, cls: string) => (
    <MainPicture event={event} template={template} shape={shape} uid="hero" className={cls} />
  );

  if (template === "velvet") {
    return (
      <section id="hero" className="ev-hero ev-hero-velvet" style={vars}>
        <div className="ev-hero-pin">
          <div className="ev-velvet-photo" data-velvet-photo>
            {picture("full", "h-full w-full")}
          </div>
          <div className="ev-velvet-shade" />
          <span className="ev-beam ev-beam-l" />
          <span className="ev-beam ev-beam-r" />
          <Curtain side="l" drive={hung} className="ev-tieback ev-tieback-l" data-tie="l" />
          <Curtain side="r" drive={hung} className="ev-tieback ev-tieback-r" data-tie="r" />
          <div className="ev-velvet-copy">
            <h1 className="ev-names" aria-label={event.celebrantNames}>
              <span data-name="l">{names[0]}</span>
              {names[1] && (
                <>
                  <em data-name="amp">&amp;</em>
                  <span data-name="r">{names[1]}</span>
                </>
              )}
            </h1>
            <p className="ev-hero-line" data-hero-in>
              {event.subtitle}
              <br />
              {weekday} {day} {month} {year}, {time}, {event.city}
            </p>
            <div data-hero-in>
              <Countdown targetIso={event.eventDate} moment={moment} />
            </div>
            {actions}
          </div>
        </div>
      </section>
    );
  }

  if (template === "loom") {
    return (
      <section id="hero" className="ev-hero ev-hero-loom" style={vars}>
        <Weave id="hero" strips={7} className="absolute inset-0" />
        <div className="ev-loom-patch" data-patch>
          <h1 className="ev-names" aria-label={event.celebrantNames}>
            <span data-stretch>{names[0]}</span>
            {names[1] && <span data-stretch>{names[1]}</span>}
          </h1>
          <p className="ev-hero-line" data-hero-in>
            {event.subtitle}
            <br />
            {weekday} {day} {month} {year}
            <br />
            {time}, {event.city}
          </p>
          <div data-hero-in>
            <Countdown targetIso={event.eventDate} moment={moment} />
          </div>
          {actions}
          {sideNav}
        </div>
      </section>
    );
  }

  if (template === "mihrab") {
    return (
      <section id="hero" className="ev-hero ev-hero-mihrab" style={vars}>
        <FrameDefs />
        <FramePattern className="ev-lattice" />
        <Sprig className="ev-sprig-l" />
        <Sprig className="ev-sprig-r" />
        <Lantern style={{ left: "7%", height: "24vh" }} />
        <Lantern style={{ left: "19%", height: "11vh", animationDelay: "-1.6s" }} className="max-sm:!hidden" />
        <Lantern style={{ right: "19%", height: "15vh", animationDelay: "-2.4s" }} className="max-sm:!hidden" />
        <Lantern style={{ right: "7%", height: "28vh", animationDelay: "-0.8s" }} />
        <div className="ev-mihrab-grid">
          <p className="ev-mihrab-date" data-hero-in>
            <span>{weekday}</span>
            <strong>{day}</strong>
          </p>
          <div className="ev-mihrab-arch">
            <div data-arch className="ev-arch-clip">
              {picture("arch", "h-full w-full")}
            </div>
            <FrameLines className="ev-arch-line ev-arch-line-a" />
            <FrameLines className="ev-arch-line ev-arch-line-b" />
          </div>
          <p className="ev-mihrab-date ev-mihrab-date-r" data-hero-in>
            <span>{month}</span>
            <strong>{year}</strong>
          </p>
        </div>
        <h1 className="ev-names" data-hero-in>{event.celebrantNames}</h1>
        <p className="ev-hero-line" data-hero-in>
          {event.subtitle}, {time}, {event.city}
        </p>
        <div data-hero-in>
          <Countdown targetIso={event.eventDate} moment={moment} />
        </div>
        {actions}
      </section>
    );
  }

  if (template === "garden") {
    return (
      <section id="hero" className="ev-hero ev-hero-garden" style={vars}>
        <Vine length={920} className="ev-vine-l" seed={1} />
        <Vine length={920} className="ev-vine-r" flip seed={3} />
        <div className="ev-garden-grid">
          <div className="ev-garden-copy">
            <h1 className="ev-names" aria-label={event.celebrantNames}>
              <span data-hero-in>{names[0]}</span>
              {names[1] && <span data-hero-in>&amp; {names[1]}</span>}
            </h1>
            <p className="ev-hero-line" data-hero-in>
              {event.subtitle}
              <br />
              {weekday} {day} {month} {year}, {time}
              <br />
              {event.city}
            </p>
            <div data-hero-in>
              <Countdown targetIso={event.eventDate} moment={moment} />
            </div>
            {actions}
          </div>
          <div className="ev-garden-moon" data-oval>
            {picture("oval", "ev-oval")}
          </div>
        </div>
      </section>
    );
  }

  const row = Array.from({ length: 6 }, () => event.celebrantNames);
  return (
    <section id="hero" className="ev-hero ev-hero-carnival" style={vars}>
      <Bunting />
      <h1 className="sr-only">{event.title}</h1>
      <div className="ev-marquee" aria-hidden="true">
        {[0, 1, 2].map((r) => (
          <div key={r} className="ev-marquee-row" data-marquee={r % 2 ? "-1" : "1"}>
            {[...row, ...row].map((t, i) => (
              <span key={i}>{t}</span>
            ))}
          </div>
        ))}
      </div>
      <div className="ev-carnival-front">
        <VelocityTilt returnHome className="ev-sticker" >
          <div data-pop-in>{picture("card", "ev-sticker-img")}</div>
          <Burst className="ev-datebadge">
            <b>{day}</b>
            {fmt({ month: "short" })}
          </Burst>
        </VelocityTilt>
        <div className="ev-carnival-copy">
          <p className="ev-carnival-title" data-hero-in>{event.title}</p>
          <p className="ev-hero-line" data-hero-in>
            {event.subtitle}
            <br />
            {weekday} {day} {month}, {time}, {event.city}
          </p>
          <div data-hero-in>
            <Countdown targetIso={event.eventDate} moment={moment} />
          </div>
          {actions}
        </div>
      </div>
    </section>
  );
}
