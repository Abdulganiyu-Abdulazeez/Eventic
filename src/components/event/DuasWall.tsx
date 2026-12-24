"use client";

import { useEffect, useMemo, useState } from "react";
import type { EventRecord, GuestDua } from "@/lib/types";
import { ARABIC_FONT_HREF, WALL_COPY, type ResolvedDesign } from "@/lib/event-design";
import { LiquidHeart, ProgressButton, SquashToggle } from "@/components/motion/kit";
import { Heading } from "./Heading";

const ARABIC = /[\u0600-\u06FF]/;

export function DuasWall({
  event,
  design,
  duas,
  wishes,
  onDuas,
  notify,
}: {
  event: EventRecord;
  design: ResolvedDesign;
  duas: GuestDua[];
  /** Messages that came with cash gifts. */
  wishes: Array<{ id: string; author: string; message: string }>;
  onDuas: (next: GuestDua[]) => void;
  notify: (msg: string) => void;
}) {
  const copy = WALL_COPY[design.wallWord];
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [anon, setAnon] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [limit, setLimit] = useState(9);
  const [said, setSaid] = useState<Set<string>>(new Set());
  const [fresh, setFresh] = useState<string | null>(null);
  const storeKey = `eventic_ameen_${event.slug}`;

  useEffect(() => {
    try {
      setSaid(new Set(JSON.parse(localStorage.getItem(storeKey) || "[]") as string[]));
    } catch {
      // Private mode: taps simply are not remembered
    }
  }, [storeKey]);

  const most = Math.max(1, ...duas.map((d) => d.ameenCount));
  const cards = useMemo(
    () => [
      ...duas.map((d) => ({
        id: d.id,
        author: d.isAnonymous ? "Someone who loves you" : d.guestName,
        message: d.message,
        count: d.ameenCount as number | null,
      })),
      ...wishes.map((w) => ({ ...w, count: null as number | null })),
    ],
    [duas, wishes]
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const res = await fetch(`/api/events/${event.slug}/duas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guestName: name, message, isAnonymous: anon }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setFresh(data.dua.id);
      onDuas([data.dua, ...duas]);
      setMessage("");
      notify(`Your ${copy.one} is on the wall.`);
    } catch (err) {
      setFailed(true);
      notify(err instanceof Error && err.message ? err.message : "That did not send. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function sayAmeen(id: string) {
    if (said.has(id)) return;
    const next = new Set(said).add(id);
    setSaid(next);
    try {
      localStorage.setItem(storeKey, JSON.stringify([...next]));
    } catch {
      // ignore
    }
    const bump = (by: number) =>
      onDuas(duas.map((d) => (d.id === id ? { ...d, ameenCount: d.ameenCount + by } : d)));
    bump(1);
    const res = await fetch(`/api/events/${event.slug}/duas`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ duaId: id, action: "ameen" }),
    }).catch(() => null);
    if (!res?.ok) {
      bump(0);
      setSaid(said);
      notify("That did not go through. Try again.");
    }
  }

  const hasArabic =
    design.prayers.some((p) => ARABIC.test(p.original || p.text)) ||
    cards.some((c) => ARABIC.test(c.message));

  return (
    <section id="duas" className="ev-sec ev-duas">
      {hasArabic && <link rel="stylesheet" href={ARABIC_FONT_HREF} precedence="default" />}
      <div className="ev-wrap">
        <Heading>{`${copy.title} for ${event.celebrantNames}`}</Heading>

        {design.prayers.length > 0 && (
          <div className="ev-prayers">
            {design.prayers.map((p) => (
              <blockquote key={p.id} data-reveal>
                {p.original && (
                  <p
                    className="ev-prayer-original"
                    {...(ARABIC.test(p.original) ? { lang: "ar", dir: "rtl" } : {})}
                  >
                    {p.original}
                  </p>
                )}
                {p.text && <p className="ev-prayer-text">{p.text}</p>}
                {p.source && <cite>{p.source}</cite>}
              </blockquote>
            ))}
          </div>
        )}

        {design.enableDuas && (
          <form onSubmit={submit} className="ev-dua-form ev-panel" data-reveal>
            <label className="ev-field">
              <span>{`Write a ${copy.one}`}</span>
              <textarea
                required
                rows={3}
                maxLength={400}
                dir="auto"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={
                  design.wallWord === "duas"
                    ? "May Allah put barakah in your home..."
                    : "May your home always be full of laughter..."
                }
              />
            </label>
            <div className="ev-dua-row">
              <label className="ev-field">
                <span>Your name</span>
                <input required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
              </label>
              <span className="ev-dua-anon">
                <SquashToggle checked={anon} onChange={setAnon} label="Hide my name on the wall" />
                Hide my name
              </span>
              <ProgressButton type="submit" busy={busy} failed={failed} className="ev-btn">
                {`Send ${copy.one}`}
              </ProgressButton>
            </div>
          </form>
        )}

        {cards.length > 0 ? (
          <ul className="ev-wall">
            {cards.slice(0, limit).map((c) => (
              <li key={c.id} className="ev-panel" data-fresh={c.id === fresh} data-reveal>
                <p dir="auto" className={ARABIC.test(c.message) ? "ev-arabic" : undefined}>
                  {c.message}
                </p>
                <footer>
                  <span>{c.author}</span>
                  {c.count !== null && (
                    <button
                      type="button"
                      onClick={() => sayAmeen(c.id)}
                      aria-pressed={said.has(c.id)}
                      aria-label={`Say ${copy.tap}. ${c.count} so far.`}
                      className="ev-ameen mk-press"
                    >
                      <LiquidHeart value={said.has(c.id) ? 1 : 0.12 + (c.count / most) * 0.5} size={34} />
                      <span>
                        {copy.tap} <b>{c.count}</b>
                      </span>
                      {said.has(c.id) && (
                        <i key="up" className="ev-ameen-up" aria-hidden="true">
                          {copy.tap}
                        </i>
                      )}
                    </button>
                  )}
                </footer>
              </li>
            ))}
          </ul>
        ) : (
          design.enableDuas && (
            <p className="ev-empty">{`No ${copy.many} yet. Yours can be the first.`}</p>
          )
        )}
        {cards.length > limit && (
          <div className="mt-8 text-center">
            <button type="button" className="ev-btn ev-btn-ghost mk-press" onClick={() => setLimit(limit + 12)}>
              {`Show more ${copy.many}`}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
