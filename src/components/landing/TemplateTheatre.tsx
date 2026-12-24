"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Pause, Play } from "lucide-react";
import { templatesFor, type TemplateId } from "@/lib/event-design";
import { LOOKS } from "@/lib/showcase";
import { deriveEventPalette, paletteVars } from "@/lib/theme-engine";
import { LiquidHeart, Magnetic, TabPills, prefersReduced, type PillItem } from "@/components/motion/kit";
import { Curtain } from "@/components/event/Curtain";
import { Domes } from "@/components/event/ornaments";
import { TemplateArt, TemplateFonts } from "@/components/dashboard/TemplatePreview";
import "./landing.css";

const SCREEN = { phone: [390, 780], laptop: [1280, 760] } as const;

/**
 * The product itself, playing: a real event page in a frame, opened and scrolled by a pretend guest.
 * Nothing here is drawn for the landing page, so it can never look different from what hosts get.
 */
export function TemplateTheatre({ device = "phone" }: { device?: keyof typeof SCREEN }) {
  const [tpl, setTpl] = useState<TemplateId>("velvet");
  const [pair, setPair] = useState(0);
  const [run, setRun] = useState(0);
  const [ready, setReady] = useState(false);
  const [near, setNear] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [chosen, setChosen] = useState(false);
  const [scale, setScale] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [w, h] = SCREEN[device];

  const p = LOOKS[pair];
  const vars = paletteVars(deriveEventPalette(p.a, p.b)) as CSSProperties;
  const designs = templatesFor(p.faith);
  const tabs: PillItem<TemplateId>[] = designs.map((t) => ({ id: t.id, label: t.name.split(" ").pop()! }));
  const query = `template=${tpl}&faith=${p.faith}&look=${pair}`;

  function show(next: { tpl?: TemplateId; pair?: number }) {
    setReady(false);
    if (next.tpl) setTpl(next.tpl);
    if (next.pair !== undefined) setPair(next.pair);
    setRun((r) => r + 1);
  }

  // Load the page only while it is on screen, at the size it will be shown
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    setPlaying(!prefersReduced());
    const ro = new ResizeObserver(() => setScale(el.clientWidth / w));
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => {
      setNear(e.isIntersecting);
      if (!e.isIntersecting) setReady(false);
    });
    io.observe(el);
    return () => {
      ro.disconnect();
      io.disconnect();
    };
  }, [w]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
      if (e.data?.eventic === "ready") setReady(true);
      if (e.data?.eventic === "done") {
        // Left alone, it moves on to the next design
        const i = designs.findIndex((t) => t.id === tpl);
        show(chosen ? {} : { tpl: designs[(i + 1) % designs.length].id, pair: (pair + 1) % LOOKS.length });
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  });

  useEffect(() => {
    if (ready) frame.current?.contentWindow?.postMessage({ eventic: playing ? "play" : "pause" }, window.location.origin);
  }, [ready, playing]);

  return (
    <div style={vars} className={`lt lt-${device}`}>
      <TemplateFonts />
      <div className="lt-device">
        <div
          ref={stage}
          className="lt-stage"
          style={{ aspectRatio: `${w} / ${h}` }}
          onMouseMove={(e) => {
            // Your own pointer takes over the page's cursor effect
            const box = e.currentTarget.getBoundingClientRect();
            frame.current?.contentWindow?.dispatchEvent(
              new MouseEvent("mousemove", { clientX: (e.clientX - box.left) / scale, clientY: (e.clientY - box.top) / scale })
            );
          }}
        >
          <div className="tp lt-poster" aria-hidden="true">
            {tpl === "velvet" ? (
              <Curtain key={pair} side="both" className="lt-cloth" />
            ) : (
              <Domes.Provider value={p.faith === "muslim"}>
                <TemplateArt id={tpl} name={p.who} uid={`theatre-${device}`} />
              </Domes.Provider>
            )}
          </div>
          {near && scale > 0 && (
            <div className="lt-live" data-ready={ready} inert>
              <iframe
                key={`${query}${run}`}
                ref={frame}
                title={`${p.who}, an example event page`}
                src={`/e/${p.demo}?${query}&embed=1`}
                tabIndex={-1}
                style={{ width: w, height: h, transform: `scale(${scale})` }}
              />
            </div>
          )}
        </div>
      </div>
      <div className="lt-controls">
        <div className="lt-tabs">
          <TabPills
            label="Template"
            items={tabs}
            active={tpl}
            onChange={(id) => {
              setChosen(true);
              show({ tpl: id });
            }}
            tabClassName="px-3.5 py-2.5 text-sm font-semibold"
          />
        </div>
        <div className="lt-row">
          <div className="flex gap-2.5" role="radiogroup" aria-label="Event colours">
            {LOOKS.map((x, i) => (
              <button
                key={x.name}
                type="button"
                role="radio"
                aria-checked={i === pair}
                aria-label={x.name}
                onClick={() => {
                  setChosen(true);
                  show({ pair: i });
                }}
                className="lt-swatch mk-press"
                style={{ background: `linear-gradient(135deg, ${x.a} 50%, ${x.b} 50%)` }}
              />
            ))}
          </div>
          <div className="flex items-center gap-2.5">
            <button type="button" className="lt-play mk-press" aria-label={playing ? "Pause the demo" : "Play the demo"} onClick={() => setPlaying(!playing)}>
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <Magnetic>
              <a href={`/e/${p.demo}?${query}`} className="dk-btn mk-press">
                <span className="mag-label">Walk through it</span>
              </a>
            </Magnetic>
          </div>
        </div>
      </div>
    </div>
  );
}

const WALL = [
  { t: "May Allah put barakah in your home and give you patience with each other.", n: "Alhaja Risikat", tap: "Ameen", c: 34 },
  { t: "May your table never be empty and your door always be open.", n: "Pastor Ike", tap: "Amen", c: 27 },
  { t: "May every door you knock on this year open before the second knock.", n: "Hauwa Bello", tap: "Ameen", c: 15 },
];

/** Working sample of the duas wall. Nothing here is saved. */
export function DuaSample() {
  const [said, setSaid] = useState<number[]>([]);
  return (
    <div className="grid gap-4 md:grid-cols-3" style={paletteVars(deriveEventPalette("#0B6B4F", "#E0B354")) as CSSProperties}>
      {WALL.map((w, i) => {
        const on = said.includes(i);
        return (
          <div key={w.n} className="flex flex-col justify-between rounded-[28px] bg-[var(--ui-panel)] p-6 text-[var(--ui-ink)]">
            <p className="text-lg leading-snug">{w.t}</p>
            <div className="mt-6 flex items-center justify-between text-sm">
              <span className="text-[var(--ui-muted)]">{w.n}</span>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => setSaid(on ? said.filter((x) => x !== i) : [...said, i])}
                className="mk-press flex min-h-[44px] items-center gap-2 font-bold"
              >
                <LiquidHeart value={on ? 1 : 0.3} size={40} />
                {w.tap} {w.c + (on ? 1 : 0)}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
