"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Sparkles } from "lucide-react";
import { COLOUR_BAR, barColour, barSpot, colourName, hexToHsl, matchColour, normalizeHex, readColour } from "@/lib/theme-engine";
import "./colour-picker.css";

type Which = 0 | 1;
/** The exact colour, and where the indicator rests on the bar from 0 to 1. */
interface Pick {
  hex: string;
  at: number;
}
const LABEL = ["First colour", "Second colour"] as const;
const unit = (n: number) => Math.min(1, Math.max(0, n));
const pick = (hex: string): Pick => ({ hex, at: barSpot(hex) });
/** The bar's ends stay flat under the resting indicator, so what it covers is what you get. */
const EDGE = 24;
const PAINT = `linear-gradient(to right, ${COLOUR_BAR.map(
  (hex, i) => `${hex} calc(${EDGE}px + (100% - ${EDGE * 2}px) * ${i / (COLOUR_BAR.length - 1)})`
).join(", ")})`;

/** Our own names first, then every colour name the browser knows. */
function understand(text: string): string | null {
  const known = readColour(text);
  if (known) return known;
  const word = text.toLowerCase().replace(/[^a-z]/g, "");
  if (!word || typeof document === "undefined") return null;
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return null;
  // An unknown name leaves the old value in place, so two different starts must agree
  ctx.fillStyle = "#010203";
  ctx.fillStyle = word;
  const first = String(ctx.fillStyle);
  ctx.fillStyle = "#030201";
  ctx.fillStyle = word;
  return first === String(ctx.fillStyle) && /^#[0-9a-f]{6}$/.test(first) ? first.toUpperCase() : null;
}

/** One bar with an indicator. Drag it, tap a spot, or slide two fingers sideways over it. */
function ColourBar({ label, value, onSlide }: { label: string; value: Pick; onSlide: (at: number) => void }) {
  const bar = useRef<HTMLDivElement>(null);
  const at = useRef(value.at);
  const slide = useRef(onSlide);
  useEffect(() => {
    at.current = value.at;
    slide.current = onSlide;
  });

  function go(next: number) {
    at.current = unit(next);
    slide.current(at.current);
  }

  // React listens passively, and a sideways swipe must not also send the browser back a page
  useEffect(() => {
    const el = bar.current!;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      go(at.current + e.deltaX / (el.clientWidth * 1.5));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  function follow(e: PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    go((e.clientX - box.left - EDGE) / (box.width - EDGE * 2));
  }

  function onKey(e: KeyboardEvent) {
    const step = e.shiftKey ? 0.05 : 0.01;
    const next =
      e.key === "ArrowRight" || e.key === "ArrowUp" ? at.current + step
      : e.key === "ArrowLeft" || e.key === "ArrowDown" ? at.current - step
      : e.key === "Home" ? 0
      : e.key === "End" ? 1
      : null;
    if (next === null) return;
    e.preventDefault();
    go(next);
  }

  return (
    <div
      ref={bar}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value.at * 100)}
      aria-valuetext={colourName(value.hex)}
      className="cp-bar"
      style={{ background: PAINT }}
      onKeyDown={onKey}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        // A finger may only be scrolling past, so a touch waits until it slides or lifts
        if (e.pointerType !== "touch") follow(e);
      }}
      onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && follow(e)}
      onPointerUp={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && e.pointerType === "touch" && follow(e)}
    >
      <span className="cp-rail">
        <span className="cp-thumb" style={{ left: `${value.at * 100}%`, background: value.hex }} />
      </span>
    </div>
  );
}

/**
 * Both event colours, one bar each. The bars hold only colours worth wearing to an event; anything
 * else can be typed as a # code or a name, and is kept exactly.
 */
export function TwoColorPicker({
  primaryColor,
  secondaryColor,
  onChange,
  look,
  children,
}: {
  primaryColor: string;
  secondaryColor: string;
  onChange: (primary: string, secondary: string) => void;
  /** A small picture of the guest site, shown where there is room. */
  look?: ReactNode;
  /** Anything to say under the colours, such as whether they are saved. */
  children?: ReactNode;
}) {
  const id = useId();
  const [colours, setColours] = useState<[Pick, Pick]>(() => [
    pick(normalizeHex(primaryColor, "#AF390A")),
    pick(normalizeHex(secondaryColor, "#C8A044")),
  ]);
  const [typing, setTyping] = useState<{ i: Which; text: string } | null>(null);
  const [unknown, setUnknown] = useState<Which | null>(null);
  const [tries, setTries] = useState(0);
  const now = useRef(colours);
  const frame = useRef(0);
  const report = useRef(onChange);
  useEffect(() => {
    report.current = onChange;
  });

  // The page recolours at most once a frame, however fast the finger moves
  function set(i: Which, next: Pick) {
    now.current = i === 0 ? [next, now.current[1]] : [now.current[0], next];
    setColours(now.current);
    setUnknown(null);
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      report.current(now.current[0].hex, now.current[1].hex);
    });
  }

  function type(i: Which, text: string) {
    setTyping({ i, text });
    setUnknown(null);
    // A three-digit code may still be on its way to six, so it waits for Enter
    if (/^\s*#?[0-9a-f]{3}\s*$/i.test(text) && !/^[a-z]+$/i.test(text.trim())) return;
    const hex = understand(text);
    if (hex) set(i, pick(hex));
  }

  function finish(i: Which) {
    if (typing?.i !== i) return;
    const hex = understand(typing.text);
    setTyping(null);
    if (hex) set(i, pick(hex));
    else if (typing.text.trim()) setUnknown(i);
  }

  return (
    <div className="cp" data-look={Boolean(look)}>
      <div className="cp-main">
        <fieldset className="cp-codes">
          <legend>Type your colour codes</legend>
          <p id={`${id}how`}>Six letters or numbers, with or without the #. We use that exact colour.</p>
          <div>
            {([0, 1] as Which[]).map((i) => (
              <div key={i}>
                <label htmlFor={`${id}${i}`}>{LABEL[i]}</label>
                <span className="cp-code" data-bad={unknown === i}>
                  <span className="cp-chip" style={{ background: colours[i].hex }} aria-hidden="true" />
                  <span aria-hidden="true">#</span>
                  <input
                    id={`${id}${i}`}
                    value={typing?.i === i ? typing.text : colours[i].hex.slice(1)}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => type(i, e.target.value.replace(/^[\s#]+/, ""))}
                    onBlur={() => finish(i)}
                    onKeyDown={(e) => {
                      if (e.key !== "Enter") return;
                      e.preventDefault();
                      finish(i);
                    }}
                    placeholder={i ? "C8A044" : "AF390A"}
                    aria-describedby={unknown === i ? `${id}bad` : `${id}how`}
                    aria-invalid={unknown === i}
                    maxLength={24}
                    spellCheck={false}
                    autoComplete="off"
                    autoCapitalize="characters"
                  />
                </span>
              </div>
            ))}
          </div>
          {unknown !== null && (
            <p id={`${id}bad`} className="cp-bad" role="alert">
              That code is not complete, so we kept your last colour. A full code looks like C8A044.
            </p>
          )}
        </fieldset>
        <p className="cp-or">Or slide to a colour</p>
        {([0, 1] as Which[]).map((i) => {
          const c = colours[i];
          return (
            <div key={i}>
              <p className="cp-top">
                <b>{LABEL[i]}</b>
                <span>{colourName(c.hex)}</span>
              </p>
              <ColourBar label={LABEL[i]} value={c} onSlide={(at) => set(i, { at, hex: barColour(at) })} />
            </div>
          );
        })}

        <div className="cp-foot">
          <button
            type="button"
            className="dk-btn dk-btn-quiet mk-press"
            onClick={() => {
              const at = barSpot(matchColour(hexToHsl(now.current[0].hex), tries));
              set(1, { at, hex: barColour(at) });
              setTries(tries + 1);
            }}
          >
            <Sparkles className="h-4 w-4" />
            {tries ? "Try another match" : "Match my first colour"}
          </button>
          {children}
        </div>
      </div>

      {look && <div className="cp-look" aria-hidden="true">{look}</div>}
    </div>
  );
}
