import type { EventType } from "./types";

export interface DerivedEventPalette {
  primaryInput: string;
  secondaryInput: string;
  bg: string;
  surface: string;
  surfaceTint: string;
  ink: string;
  muted: string;
  accent: string;
  accentDeep: string;
  accentSoft: string;
  accentOnText: string;
  secondary: string;
  secondaryDeep: string;
  secondarySoft: string;
  secondaryOnText: string;
  curtainBg: string;
  border: string;
}

export interface CuratedColorPair {
  name: string;
  primary: string;
  secondary: string;
}

export const CURATED_COLOR_PAIRS: CuratedColorPair[] = [
  { name: "Terracotta & Champagne", primary: "#AF390A", secondary: "#C8A044" },
  { name: "Emerald & Gold", primary: "#0E6B47", secondary: "#C8A044" },
  { name: "Burgundy & Rose Gold", primary: "#7D1D3B", secondary: "#D4A373" },
  { name: "Royal Navy & Peach", primary: "#1D3557", secondary: "#E29578" },
  { name: "Plum & Sand", primary: "#5B236E", secondary: "#C9A14A" },
  { name: "Teal & Coral", primary: "#0F6B72", secondary: "#D96B43" },
  { name: "Olive & Burnt Ochre", primary: "#4A5D23", secondary: "#B87333" },
  { name: "Cobalt & Silver", primary: "#1E40AF", secondary: "#94A3B8" },
];

export interface CursorEffectMeta {
  id: "hearts" | "confetti" | "stars" | "rings" | "petals" | "sparks";
  label: string;
  description: string;
}

export function getCursorEffectForEventType(eventType: EventType): CursorEffectMeta {
  switch (eventType) {
    case "wedding":
      return {
        id: "hearts",
        label: "Hearts & Rings",
        description: "Subtle drifting hearts and gold rings in your two colours.",
      };
    case "birthday":
      return {
        id: "confetti",
        label: "Confetti Ribbons",
        description: "Crisp falling ribbons and festive dots in your two colours.",
      };
    case "graduation":
      return {
        id: "stars",
        label: "Milestone Stars",
        description: "Clean four-point stars and glints in your two colours.",
      };
    case "anniversary":
      return {
        id: "rings",
        label: "Twin Rings & Glints",
        description: "Interlocking rings and warm light motes in your two colours.",
      };
    case "naming":
      return {
        id: "petals",
        label: "Soft Petals",
        description: "Gentle drifting petals in your two colours.",
      };
    default:
      return {
        id: "sparks",
        label: "Celebration Sparks",
        description: "Minimal geometric glints in your two colours.",
      };
  }
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function normalizeHex(input: string | undefined, fallback: string): string {
  if (!input) return fallback;
  const cleaned = input.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const expanded = cleaned
      .split("")
      .map((c) => c + c)
      .join("");
    return `#${expanded.toUpperCase()}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  return fallback;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = normalizeHex(hex, "#AF390A").slice(1);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (v: number) =>
    clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0").toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
  }

  return [h, s * 100, l * 100];
}

function hslToHex(h: number, s: number, l: number): string {
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = ln - c / 2;

  let r = 0;
  let g = 0;
  let b = 0;

  const hh = ((h % 360) + 360) % 360;
  if (hh < 60) [r, g, b] = [c, x, 0];
  else if (hh < 120) [r, g, b] = [x, c, 0];
  else if (hh < 180) [r, g, b] = [0, c, x];
  else if (hh < 240) [r, g, b] = [0, x, c];
  else if (hh < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hex1: string, hex2: string): number {
  const l1 = relativeLuminance(hex1);
  const l2 = relativeLuminance(hex2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function pickReadableText(bgHex: string, darkInk: string): string {
  const whiteRatio = contrastRatio(bgHex, "#FFFFFF");
  const darkRatio = contrastRatio(bgHex, darkInk);
  return whiteRatio >= darkRatio ? "#FFFFFF" : darkInk;
}

function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Given the celebrant's two chosen event colours, computes a contrast-safe,
 * harmonious UI palette that works cleanly across both the public event site
 * and the host dashboard without harsh neon glare or unreadable text.
 */
export function deriveEventPalette(
  primaryColor?: string,
  secondaryColor?: string
): DerivedEventPalette {
  const pHex = normalizeHex(primaryColor, "#AF390A");
  const sHex = normalizeHex(secondaryColor, "#C8A044");

  const [pH, pS, pL] = rgbToHsl(...hexToRgb(pHex));
  const [sH, sS, sL] = rgbToHsl(...hexToRgb(sHex));

  // Calibrate primary accent so buttons and headings have crisp contrast against white/canvas
  const calibratedPrimaryL = clamp(pL, 26, 46);
  const calibratedPrimaryS = clamp(pS, 28, 82);
  const accent = hslToHex(pH, calibratedPrimaryS, calibratedPrimaryL);
  const accentDeep = hslToHex(
    pH,
    clamp(calibratedPrimaryS + 4, 30, 86),
    clamp(calibratedPrimaryL - 12, 14, 34)
  );

  // Calibrate secondary accent so it glows on dark sections and reads well as a highlight
  const calibratedSecondaryL = clamp(sL, 38, 62);
  const calibratedSecondaryS = clamp(sS, 28, 78);
  const secondary = hslToHex(sH, calibratedSecondaryS, calibratedSecondaryL);
  const secondaryDeep = hslToHex(
    sH,
    clamp(calibratedSecondaryS + 4, 30, 82),
    clamp(calibratedSecondaryL - 16, 22, 44)
  );

  // Soft tinted canvas pulled subtly toward the primary/secondary temperature
  const bgHue = sS > 15 ? (pH * 0.45 + sH * 0.55) : pH;
  const bg = hslToHex(bgHue, clamp(Math.min(pS, 30), 14, 26), 95.5);
  const surfaceTint = hslToHex(sH, clamp(Math.min(sS, 32), 14, 28), 92.5);

  // Rich deep ink & muted text derived from primary hue
  const ink = hslToHex(pH, clamp(pS * 0.45, 18, 42), 11);
  const muted = hslToHex(pH, clamp(pS * 0.35, 14, 32), 34);
  const curtainBg = hslToHex(pH, clamp(pS * 0.52, 22, 48), 10);

  return {
    primaryInput: pHex,
    secondaryInput: sHex,
    bg,
    surface: "#FFFFFF",
    surfaceTint,
    ink,
    muted,
    accent,
    accentDeep,
    accentSoft: hexToRgba(accent, 0.11),
    accentOnText: pickReadableText(accent, ink),
    secondary,
    secondaryDeep,
    secondarySoft: hexToRgba(secondary, 0.16),
    secondaryOnText: pickReadableText(secondary, ink),
    curtainBg,
    border: hexToRgba(ink, 0.12),
  };
}
