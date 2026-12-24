import type { EventType } from "./types";

export interface DerivedEventPalette {
  primaryInput: string;
  secondaryInput: string;
  bg: string;
  surface: string;
  surfaceTint: string;
  /** The first colour at its most saturated depth, for full-width bands. */
  rich: string;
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

/** Lowers lightness until the colour carries light text at the wanted contrast. */
function deepTone(h: number, s: number, l: number, text: string, min: number): string {
  let level = l;
  let hex = hslToHex(h, s, level);
  while (contrastRatio(hex, text) < min && level > 4) {
    level -= 1;
    hex = hslToHex(h, s, level);
  }
  return hex;
}

/** Raises lightness until the colour reads against a dark surface at the wanted contrast. */
function brightTone(h: number, s: number, l: number, against: string, min: number): string {
  let level = l;
  let hex = hslToHex(h, s, level);
  while (contrastRatio(hex, against) < min && level < 92) {
    level += 1;
    hex = hslToHex(h, s, level);
  }
  return hex;
}

/**
 * Turns the celebrant's two colours into a deep palette. The first colour becomes the
 * room itself (page, panels, bands) and the second becomes the light in it (buttons,
 * headings, glints). Every pairing is contrast-checked, so pale or neon picks still
 * produce readable pages.
 */
export function deriveEventPalette(
  primaryColor?: string,
  secondaryColor?: string
): DerivedEventPalette {
  const pHex = normalizeHex(primaryColor, "#AF390A");
  const sHex = normalizeHex(secondaryColor, "#C8A044");

  let [pH, pS] = rgbToHsl(...hexToRgb(pHex));
  const [sH, sS, sL] = rgbToHsl(...hexToRgb(sHex));

  // White, grey and black have no hue of their own: borrow a trace of the second colour
  if (pS < 6) {
    pH = sH;
    pS = Math.min(sS * 0.3, 18);
  }
  // Gold and yellow turn olive when darkened, so lean them toward amber
  const warm = (h: number) => (h > 34 && h < 72 ? 24 + (h - 34) * 0.2 : h);
  const roomH = warm(pH);
  const roomS = clamp(pS, 0, 84);
  const ink = hslToHex(sS > 8 ? sH : pH, 46, 94);
  const muted = hslToHex(sS > 8 ? sH : pH, 24, 79);

  const curtainBg = hslToHex(roomH, roomS * 0.9, 7);
  const bg = deepTone(roomH, roomS * 0.92, 13, ink, 11);
  const surface = deepTone(roomH, roomS * 0.8, 19, ink, 9);
  const surfaceTint = deepTone(roomH, roomS * 0.74, 25, ink, 7);
  const rich = deepTone(roomH, roomS, 33, ink, 6.4);
  const secondaryDeep = deepTone(warm(sH), clamp(sS, 0, 72), 21, ink, 8);

  const accent = brightTone(sH, clamp(sS, 0, 82), clamp(sL, 60, 74), surfaceTint, 5);
  const accentDeep = hslToHex(sH, clamp(sS, 0, 78), 46);
  const secondary = brightTone(pH, clamp(pS, 0, 88), 60, surface, 4.5);

  return {
    primaryInput: pHex,
    secondaryInput: sHex,
    bg,
    surface,
    surfaceTint,
    rich,
    ink,
    muted,
    accent,
    accentDeep,
    accentSoft: hexToRgba(accent, 0.16),
    accentOnText: pickReadableText(accent, curtainBg),
    secondary,
    secondaryDeep,
    secondarySoft: hexToRgba(secondary, 0.2),
    secondaryOnText: pickReadableText(secondary, curtainBg),
    curtainBg,
    border: hexToRgba(ink, 0.17),
  };
}

/** The palette as CSS variables, shared by the guest site and the dashboard. */
export function paletteVars(p: DerivedEventPalette): Record<string, string> {
  return {
    "--ui-bg": p.bg,
    "--ui-panel": p.surface,
    "--ui-raised": p.surfaceTint,
    "--ui-rich": p.rich,
    "--ui-alt": p.secondaryDeep,
    "--ui-deep": p.curtainBg,
    "--ui-ink": p.ink,
    "--ui-muted": p.muted,
    "--ui-accent": p.accent,
    "--ui-accent-deep": p.accentDeep,
    "--ui-on-accent": p.accentOnText,
    "--ui-second": p.secondary,
    "--ui-line": p.border,
    "--ui-c1": p.primaryInput,
    "--ui-c2": p.secondaryInput,
  };
}
