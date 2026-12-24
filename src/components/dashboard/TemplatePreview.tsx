"use client";

import { useContext } from "react";
import { TEMPLATES, getTemplate, type TemplateId, type Tradition } from "@/lib/event-design";
import { Bunting, Domes, FrameLines, FramePattern, Sprig, Vine, Weave } from "@/components/event/ornaments";
import { Curtain } from "@/components/event/Curtain";
import "@/components/event/event-templates.css";
import "./dashboard.css";

const FACE: Record<TemplateId, React.CSSProperties> = {
  velvet: { fontFamily: '"Bodoni Moda", serif', fontVariationSettings: '"opsz" 26' },
  loom: { fontFamily: '"Anybody", sans-serif', fontWeight: 800, fontStretch: "125%", fontSize: "1.25rem" },
  mihrab: { fontFamily: '"El Messiri", serif', fontWeight: 600 },
  garden: { fontFamily: '"Cormorant Upright", serif', fontWeight: 500, fontSize: "2.2rem" },
  carnival: { fontFamily: '"Bagel Fat One", sans-serif', fontSize: "2rem" },
};

export function TemplateFonts() {
  return (
    <>
      {TEMPLATES.map((t) => (
        <link key={t.id} rel="stylesheet" href={t.fontsHref} precedence="default" />
      ))}
    </>
  );
}

/** A small living picture of a template, drawn in whatever event colours surround it. */
export function TemplateArt({ id, name, uid }: { id: TemplateId; name: string; uid: string }) {
  const domes = useContext(Domes);
  // Size by the longest word, so long names never clip
  const longest = Math.max(4, ...name.split(/\s+/).map((w) => w.length));
  const charWidth = id === "loom" ? 0.98 : id === "carnival" ? 0.78 : 0.62;
  const size = `${Math.min(14, 84 / (longest * charWidth)).toFixed(2)}cqi`;
  const label = (
    <span className="tp-name" style={{ ...FACE[id], ...(id === "mihrab" && !domes ? { fontFamily: '"Marcellus", serif', fontWeight: 400 } : null), "--fit": size } as React.CSSProperties}>
      {name}
    </span>
  );
  return (
    <span className="tp-art">
      {id === "velvet" && (
        <>
          <Curtain side="l" rest={0.3} folds={5} className="tp-drape tp-drape-l" />
          <Curtain side="r" rest={0.3} folds={5} className="tp-drape tp-drape-r" />
          {label}
        </>
      )}
      {id === "loom" && (
        <>
          <Weave id={`tp-${uid}`} strips={6} />
          <span className="tp-patch">{label}</span>
        </>
      )}
      {id === "mihrab" && (
        <>
          <FramePattern className="tp-lattice" cols={5} rows={4} />
          <FrameLines className="tp-arch" />
          <Sprig className="tp-sprig tp-sprig-l" />
          <Sprig className="tp-sprig tp-sprig-r" />
          {label}
        </>
      )}
      {id === "garden" && (
        <>
          <span className="tp-moon" />
          <span className="absolute -left-4 top-0">
            <Vine length={460} seed={1} />
          </span>
          {label}
        </>
      )}
      {id === "carnival" && (
        <>
          <Bunting flags={9} />
          {label}
        </>
      )}
    </span>
  );
}

export function TemplateCard({
  id,
  tradition,
  name,
  uid,
  active,
  busy,
  onPick,
}: {
  id: TemplateId;
  tradition: Tradition;
  name: string;
  uid: string;
  active: boolean;
  busy?: boolean;
  onPick: () => void;
}) {
  const t = getTemplate(id, tradition);
  return (
    <button type="button" className="tp mk-press" data-on={active} aria-pressed={active} disabled={busy} onClick={onPick}>
      <TemplateArt id={id} name={name} uid={uid} />
      <span className="block p-4">
        <span className="flex items-center justify-between gap-2 text-base font-bold">
          {t.name}
          {active && <span className="text-sm font-semibold text-[var(--ui-accent)]">On your site</span>}
        </span>
        <span className="mt-1 block text-[13px] leading-snug text-[var(--ui-muted)]">{t.summary}</span>
      </span>
      <span className="tp-ring" />
    </button>
  );
}
