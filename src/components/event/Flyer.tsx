"use client";

import { useContext, type CSSProperties } from "react";
import type { EventRecord } from "@/lib/types";
import { realImage, resolveDesign, resolveFlyer, resolveHero, type EventFlyer, type TemplateId } from "@/lib/event-design";
import { SkeletonImage } from "@/components/motion/kit";
import { Curtain } from "./Curtain";
import { Bunting, Burst, Domes, FramePattern, Lantern, Vine, Weave } from "./ornaments";
import "./flyer.css";

/** The space the flyer sits in. Arches and ovals lose their corners, so text keeps clear of them. */
export type FlyerShape = "full" | "arch" | "frame" | "oval" | "card" | "banner";

const SAFE: Record<FlyerShape, [width: number, height: number]> = {
  full: [50, 12],
  arch: [66, 40],
  frame: [74, 50],
  oval: [68, 40],
  card: [80, 46],
  banner: [78, 50],
};
const CHAR: Record<TemplateId, number> = { velvet: 0.6, loom: 0.86, mihrab: 0.56, garden: 0.5, carnival: 0.68 };

/** Breaks a sentence into lines of similar length, so it can be set as large as the space allows. */
export function setLines(text: string, across = 1.7): string[] {
  const typed = text.split("\n").map((l) => l.trim()).filter(Boolean);
  if (typed.length > 1) return typed.slice(0, 5);
  const words = (typed[0] ?? "").split(/\s+/);
  const goal = Math.max(...words.map((w) => w.length), Math.ceil(Math.sqrt(text.length * across * 2)));
  const lines: string[] = [];
  for (const w of words) {
    const last = lines[lines.length - 1];
    if (last !== undefined && last.length + 1 + w.length <= goal) lines[lines.length - 1] = `${last} ${w}`;
    else lines.push(w);
  }
  return lines;
}

function Backdrop({ template, look, uid, shape }: { template: TemplateId; look: number; uid: string; shape: FlyerShape }) {
  if (template === "velvet") {
    return (
      <>
        {/* The hero already hangs curtains at its sides, so its flyer is the lit stage between them */}
        {look % 2 === 0 && shape !== "full" && <Curtain side="both" folds={7} className="fl-fill" />}
        <span className="fl-folds" />
      </>
    );
  }
  if (template === "loom") {
    return (
      <>
        <Weave id={`fl-${uid}`} strips={look % 2 ? 9 : 6} className="fl-fill" />
        <span className="fl-cloth" />
      </>
    );
  }
  if (template === "mihrab") {
    return (
      <>
        <FramePattern className="fl-lattice" cols={look % 2 ? 5 : 8} rows={look % 2 ? 6 : 9} />
        <Lantern style={{ left: "50%", height: "24%", marginLeft: -30 }} className="fl-lantern" />
      </>
    );
  }
  if (template === "garden") {
    return (
      <>
        <span className="fl-glow" />
        <Vine length={620} seed={look + 1} className="fl-vine fl-vine-l" />
        <Vine length={620} seed={look + 3} flip className="fl-vine fl-vine-r" />
      </>
    );
  }
  return (
    <>
      <span className="fl-rays" />
      <Burst points={14 + look * 2} className="fl-burst" />
      {shape !== "card" && <Bunting flags={9} />}
    </>
  );
}

/** A picture made of type and pattern. No photo is involved. */
export function FlyerArt({
  template,
  uid,
  shape: asked = "card",
  look = 0,
  top,
  main,
  foot,
  bare = false,
  className = "",
}: {
  template: TemplateId;
  uid: string;
  shape?: FlyerShape;
  /** 0 to 3. Changes the pattern, colours and frame. */
  look?: number;
  top?: string;
  main: string;
  foot?: string;
  bare?: boolean;
  className?: string;
}) {
  // An arch only stays an arch inside a Muslim event
  const domes = useContext(Domes);
  const shape = asked === "arch" && !domes ? "frame" : asked;
  const lines = setLines(main, shape === "banner" ? 4 : 1.7);
  const longest = Math.max(2, ...lines.map((l) => l.length));
  const [w, h] = SAFE[shape];
  const size = {
    "--fl-main": `min(${(w / (longest * CHAR[template])).toFixed(2)}cqw, ${(h / (lines.length * 1.02)).toFixed(2)}cqh)`,
  } as CSSProperties;
  return (
    <div
      className={`fl ${className}`}
      data-t={template}
      data-shape={shape}
      data-look={look}
      data-domes={domes || undefined}
      role={bare ? undefined : "img"}
      aria-hidden={bare || undefined}
      aria-label={bare ? undefined : [top, main.replace(/\n/g, " "), foot].filter(Boolean).join(". ")}
    >
      <Backdrop template={template} look={look} uid={uid} shape={shape} />
      {!bare && (
        <div className="fl-copy" style={size}>
          {top && <span className="fl-top">{top}</span>}
          <span className="fl-main">
            {lines.map((l, i) => (
              <span key={i}>{l}</span>
            ))}
          </span>
          {foot && <span className="fl-foot">{foot}</span>}
        </div>
      )}
    </div>
  );
}

/** The one main picture: the host's own if they added one, otherwise their text flyer. */
export function MainPicture({
  event,
  template,
  shape,
  uid = "main",
  className = "",
  flyer,
  bare,
}: {
  event: EventRecord;
  template: TemplateId;
  shape: FlyerShape;
  uid?: string;
  className?: string;
  /** Unsaved flyer, for the dashboard preview. */
  flyer?: EventFlyer;
  bare?: boolean;
}) {
  const around = useContext(Domes);
  const domes = around ?? resolveDesign(event).tradition === "muslim";
  const hero = flyer ? undefined : resolveHero(event);
  const f = resolveFlyer(event, flyer, template);
  const art = (hide?: boolean) => (
    <Domes.Provider value={domes}>
    <FlyerArt
      template={template} uid={uid} shape={shape} look={f.look} top={f.top} main={f.main} foot={f.foot}
      bare={hide} className="h-full w-full"
    />
    </Domes.Provider>
  );
  if (!hero) return <div className={className}>{art(bare)}</div>;
  if (hero.fit === "whole" && !bare) {
    return (
      <div className={`fl-whole ${className}`} data-shape={shape === "arch" && !domes ? "frame" : shape}>
        {art(true)}
        <SkeletonImage src={hero.url} alt={`${event.title} flyer`} className="fl-whole-img" imgClassName="!object-contain" />
      </div>
    );
  }
  return <SkeletonImage src={hero.url} alt={event.title} className={className} />;
}

/** Any smaller picture slot (gift, outfit, venue). A real photo shows; an empty slot becomes type. */
export function PictureOrType({
  src, alt, word, foot, template, uid, className = "", imgClassName, shape = "card",
}: {
  src?: string; alt: string; word: string; foot?: string; template: TemplateId; uid: string;
  className?: string; imgClassName?: string; shape?: FlyerShape;
}) {
  const real = realImage(src);
  if (real) return <SkeletonImage src={real} alt={alt} className={className} imgClassName={imgClassName} />;
  const look = [...uid].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % 4;
  return (
    <div className={className}>
      <FlyerArt template={template} uid={uid} shape={shape} look={look} main={word} foot={foot} className="h-full w-full" />
    </div>
  );
}
