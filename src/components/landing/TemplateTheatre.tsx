"use client";

import { useState, type CSSProperties } from "react";
import { TEMPLATES, type TemplateId } from "@/lib/event-design";
import { deriveEventPalette, paletteVars } from "@/lib/theme-engine";
import { LiquidHeart, Magnetic, TabPills, VelocityTilt, type PillItem } from "@/components/motion/kit";
import { TemplateArt, TemplateFonts } from "@/components/dashboard/TemplatePreview";
import "./landing.css";

const PAIRS: Array<{ name: string; a: string; b: string; who: string; demo: string }> = [
  { name: "Burnt orange and champagne", a: "#AF390A", b: "#C8A044", who: "Amara & Tunde", demo: "amara-and-tunde-2026" },
  { name: "Emerald and gold", a: "#0B6B4F", b: "#E0B354", who: "Halima & Yusuf", demo: "amara-and-tunde-2026" },
  { name: "Wine and blush", a: "#8E2448", b: "#E3A6A1", who: "Zainab at 30", demo: "zainab-at-30" },
  { name: "Royal blue and silver", a: "#1F3FA8", b: "#C9D3E6", who: "Dr. Ifeanyi", demo: "zainab-at-30" },
  { name: "Purple and lilac", a: "#5B2A86", b: "#D7B8F3", who: "Baby Ireti", demo: "zainab-at-30" },
];
const TABS: PillItem<TemplateId>[] = TEMPLATES.map((t) => ({ id: t.id, label: t.name.split(" ").pop()! }));

/** The product, on the landing page: pick a design, pick two colours, pick it up. */
export function TemplateTheatre() {
  const [tpl, setTpl] = useState<TemplateId>("velvet");
  const [pair, setPair] = useState(0);
  const p = PAIRS[pair];
  const vars = paletteVars(deriveEventPalette(p.a, p.b)) as CSSProperties;
  return (
    <div style={vars} className="lt">
      <TemplateFonts />
      <VelocityTilt returnHome className="lt-phone">
        <div key={tpl} className="tp lt-screen">
          <TemplateArt id={tpl} name={p.who} uid="theatre" />
          <span className="lt-foot">
            <span>{TEMPLATES.find((t) => t.id === tpl)!.suits}</span>
            <LiquidHeart key={pair} value={0.72} size={44} />
          </span>
        </div>
      </VelocityTilt>
      <div className="lt-controls">
        <div className="lt-tabs">
          <TabPills label="Template" items={TABS} active={tpl} onChange={setTpl} tabClassName="px-3.5 py-2.5 text-sm font-semibold" />
        </div>
        <div className="flex items-center justify-between gap-3">
          <div className="flex gap-2.5" role="radiogroup" aria-label="Event colours">
            {PAIRS.map((x, i) => (
              <button
                key={x.name}
                type="button"
                role="radio"
                aria-checked={i === pair}
                aria-label={x.name}
                onClick={() => setPair(i)}
                className="lt-swatch mk-press"
                style={{ background: `linear-gradient(135deg, ${x.a} 50%, ${x.b} 50%)` }}
              />
            ))}
          </div>
          <Magnetic>
            <a href={`/e/${p.demo}?template=${tpl}`} className="dk-btn mk-press">
              <span className="mag-label">Walk through it</span>
            </a>
          </Magnetic>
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
