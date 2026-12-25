"use client";

import { useEffect, useRef, useState } from "react";
import { WALL_COPY, type ReadyPrayer, type WallWord } from "@/lib/event-design";
import { TabPills, type PillItem } from "@/components/motion/kit";
import "./recite.css";

const ARABIC = /[\u0600-\u06FF]/;
type Goal = "10" | "20" | "33";
const GOALS: PillItem<Goal>[] = [
  { id: "10", label: "10 times" },
  { id: "20", label: "20 times" },
  { id: "33", label: "33 times" },
];
const times = (n: number) => (n === 1 ? "once" : `${n.toLocaleString("en-NG")} times`);

/**
 * Duas already on the page. A guest picks one, reads it, and taps once each time they say it.
 * Taps are sent in small bundles, so saying a dua twenty times is not twenty requests.
 */
export function Recite({
  slug,
  word,
  prayers,
  totals,
  onTotal,
  practice,
}: {
  slug: string;
  word: WallWord;
  prayers: ReadyPrayer[];
  totals: Record<string, number>;
  onTotal: (id: string, total: number) => void;
  /** Counts on screen without saving, for the landing page demo. */
  practice?: boolean;
}) {
  const copy = WALL_COPY[word];
  const [open, setOpen] = useState(prayers[0].id);
  const [goal, setGoal] = useState<Goal>("10");
  const [round, setRound] = useState<Record<string, number>>({});
  const [mine, setMine] = useState<Record<string, number>>({});
  /** Said here but not yet counted by the server. */
  const [waiting, setWaiting] = useState<Record<string, number>>({});
  const queue = useRef<Record<string, number>>({});
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const told = useRef(onTotal);
  useEffect(() => {
    told.current = onTotal;
  });
  const storeKey = `eventic_recited_${slug}`;

  useEffect(() => {
    try {
      const kept = JSON.parse(localStorage.getItem(storeKey) || "{}") as Record<string, number>;
      if (kept && typeof kept === "object") setMine(kept);
    } catch {
      // Private mode: the count simply starts again next time
    }
  }, [storeKey]);

  const busy = useRef(false);
  const send = useRef<(leaving?: boolean) => void>(() => {});
  useEffect(() => {
    // One request at a time, so counts arrive in order and none is lost
    send.current = async (leaving = false) => {
      clearTimeout(timer.current);
      if (practice || (busy.current && !leaving)) return;
      const next = Object.entries(queue.current)[0];
      if (!next) return;
      const [id, n] = next;
      delete queue.current[id];
      busy.current = true;
      let ok = false;
      try {
        const res = await fetch(`/api/events/${slug}/recite`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prayerId: id, times: n }),
          keepalive: true,
        });
        ok = res.ok;
        if (ok) {
          const { total } = (await res.json()) as { total: number };
          told.current(id, total);
          setWaiting((w) => ({ ...w, [id]: Math.max(0, (w[id] ?? 0) - n) }));
        }
      } catch {
        ok = false;
      }
      busy.current = false;
      if (ok) return void send.current();
      // Goes out again with the next tap
      queue.current[id] = (queue.current[id] ?? 0) + n;
    };
  }, [slug, practice]);
  useEffect(() => {
    const leave = () => send.current(true);
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, []);

  const p = prayers.find((x) => x.id === open) ?? prayers[0];
  const target = Number(goal);
  const said = round[p.id] ?? 0;
  const done = said >= target;
  const total = (totals[p.id] ?? 0) + (waiting[p.id] ?? 0);

  function tap() {
    const next = done ? 1 : said + 1;
    setRound({ ...round, [p.id]: next });
    const kept = { ...mine, [p.id]: (mine[p.id] ?? 0) + 1 };
    setMine(kept);
    try {
      localStorage.setItem(storeKey, JSON.stringify(kept));
    } catch {
      // ignore
    }
    setWaiting((w) => ({ ...w, [p.id]: (w[p.id] ?? 0) + 1 }));
    queue.current[p.id] = (queue.current[p.id] ?? 0) + 1;
    navigator.vibrate?.(next === target ? [30, 60, 30] : 8);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => send.current(), next === target ? 0 : 1200);
  }

  return (
    <div className="rc ev-panel" data-reveal>
      <div className="rc-list" role="group" aria-label={`Choose a ${copy.one}`}>
        {prayers.map((x) => (
          <button key={x.id} type="button" aria-pressed={x.id === p.id} onClick={() => setOpen(x.id)}>
            <span>{x.title}</span>
            {(mine[x.id] ?? 0) > 0 && <small>{`You: ${mine[x.id]}`}</small>}
          </button>
        ))}
      </div>

      <div className="rc-page">
        <div key={p.id} className="rc-words">
          {p.original && (
            <p className="rc-original" {...(ARABIC.test(p.original) ? { lang: "ar", dir: "rtl" } : {})}>
              {p.original}
            </p>
          )}
          {p.say && <p className="rc-say">{p.say}</p>}
          {p.text && <p className={p.original ? "rc-text" : "rc-text rc-main"}>{p.text}</p>}
          {p.source && <cite>{p.source}</cite>}
        </div>

        <TabPills label="How many times" className="rc-goals" items={GOALS} active={goal} onChange={setGoal} />

        <button
          type="button"
          className="rc-tap"
          data-done={done}
          onClick={tap}
          aria-label={`I have said it. ${said} of ${target}.`}
        >
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="46" />
            <circle cx="50" cy="50" r="46" pathLength={1} style={{ strokeDashoffset: 1 - Math.min(1, said / target), opacity: said ? 1 : 0 }} />
          </svg>
          <span>
            <b key={said}>{said}</b>
            {`of ${target}`}
          </span>
        </button>
        <p className="rc-hint" role="status">
          {done
            ? word === "duas"
              ? "Ameen. May Allah accept it from you."
              : "Amen. You said it all the way through."
            : `Tap the circle each time you say the ${copy.one}`}
        </p>
        <p className="rc-total">
          {total > 0 ? `Guests have said this ${copy.one} ${times(total)}` : `Be the first to say this ${copy.one}`}
        </p>
      </div>
    </div>
  );
}
