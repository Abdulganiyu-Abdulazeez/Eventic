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

/** Hue in degrees, saturation and lightness from 0 to 100: how the colour picker thinks. */
export interface Hsl {
  h: number;
  s: number;
  l: number;
}

export function hexToHsl(hex: string): Hsl {
  const [h, s, l] = rgbToHsl(...hexToRgb(hex));
  return { h, s, l };
}

/** Names hosts use for their colours, where the browser has none or means something else. */
const NAMED: Record<string, string> = {
  gold: "#C8A044", champagne: "#E6CF9C", bronze: "#8A5A1F", "rose gold": "#D99A8B", mustard: "#D19A1C", cream: "#F5EBC8", "off white": "#F7F3E8",
  nude: "#DDB79C", peach: "#F5B08A", apricot: "#F6BE85", coffee: "#5B3A24", "coffee brown": "#5B3A24", "chocolate brown": "#4F2A15", terracotta: "#B5532F",
  "burnt orange": "#AF390A", rust: "#9C3B14", wine: "#6E1636", burgundy: "#6D1020", blush: "#EBB8B4", "blush pink": "#F0BBCB", "baby pink": "#F5BFD0", "dusty pink": "#CF9296",
  emerald: "#0E6B47", "emerald green": "#0E6B47", mint: "#A9E3C4", "mint green": "#A9E3C4", sage: "#94A684", "sage green": "#94A684", "army green": "#4B5320", "olive green": "#5B6322", "forest green": "#17492A", "bottle green": "#0B4A37", pistachio: "#C0D99A",
  "deep teal": "#0B4A50", "teal green": "#0A6C66", "turquoise blue": "#1FB5B5", "baby blue": "#A9CFEE", "sky blue": "#87C4EB", "navy blue": "#14284F", "powder blue": "#B4C7EB", "royal blue": "#1F3FA8", cobalt: "#1E40AF",
  lilac: "#CDB0EA", lavender: "#C5B3E6", plum: "#5B236E", orchid: "#D79AD3", "royal purple": "#5B2A86", "fuchsia pink": "#D6257F", "hot pink": "#E83E8C", ash: "#9A9A9A", "ash grey": "#9A9A9A", charcoal: "#36383B", lemon: "#F4E04D", "lemon green": "#A6CE39",
};

/** Reads a typed colour: a # code of three or six digits, or one of our names. */
export function readColour(text: string): string | null {
  const squash = (t: string) => t.toLowerCase().replace(/[^a-z]/g, "");
  const named = Object.keys(NAMED).find((name) => squash(name) === squash(text));
  if (named && !/[#0-9]/.test(text)) return NAMED[named];
  const code = text.trim().replace(/^#/, "");
  return /^([0-9a-f]{3}|[0-9a-f]{6})$/i.test(code) ? normalizeHex(code, "#000000") : null;
}

/** Upper hue limit, then the name when it is dark, mid and pale. */
const HUE_NAMES: [number, string, string, string][] = [
  [10, "Burgundy", "Red", "Blush"],
  [24, "Chocolate", "Burnt orange", "Peach"],
  [37, "Brown", "Orange", "Apricot"],
  [51, "Bronze", "Gold", "Champagne"],
  [66, "Olive", "Yellow", "Cream"],
  [95, "Olive", "Lime", "Pistachio"],
  [138, "Forest green", "Green", "Mint"],
  [168, "Emerald", "Emerald", "Mint"],
  [195, "Deep teal", "Teal", "Aqua"],
  [212, "Navy", "Blue", "Sky blue"],
  [250, "Navy", "Royal blue", "Powder blue"],
  [285, "Plum", "Purple", "Lilac"],
  [320, "Plum", "Magenta", "Orchid"],
  [346, "Wine", "Pink", "Blush pink"],
  [361, "Burgundy", "Red", "Blush"],
];

/** A plain name for a colour, for guests reading what to wear. */
export function colourName(hex: string): string {
  const mine = hexToRgb(hex);
  const [h, s, l] = rgbToHsl(...mine);
  // Close enough to a colour people already have a name for
  let best = "";
  let gap = 26;
  for (const [name, known] of Object.entries(NAMED)) {
    const other = hexToRgb(known);
    const d = Math.hypot(mine[0] - other[0], mine[1] - other[1], mine[2] - other[2]);
    if (d < gap) [best, gap] = [name, d];
  }
  if (best && l >= 7 && l <= 95) return best[0].toUpperCase() + best.slice(1);
  if (l < 7) return "Black";
  if (l > 95) return "White";
  if (s < 10) return l > 70 ? "Silver" : l > 30 ? "Grey" : "Charcoal";
  const [, dark, mid, pale] = HUE_NAMES.find(([limit]) => h < limit)!;
  return l < 34 ? dark : l > 72 ? pale : mid;
}

/** A second colour that sits well with the first. Each try gives a different kind of partner. */
export function matchColour(first: Hsl, attempt: number): string {
  const goldish = first.s > 25 && first.h > 28 && first.h < 62;
  const partners: Hsl[] = [
    goldish ? { h: 158, s: 77, l: 24 } : { h: 42, s: 55, l: 53 },
    { h: (first.h + 180) % 360, s: 55, l: 72 },
    { h: (first.h + 330) % 360, s: 58, l: 80 },
    { h: (first.h + 150) % 360, s: 48, l: 56 },
  ];
  const { h, s, l } = partners[attempt % partners.length];
  return hslToHex(h, s, l);
}

/** The colours along the picker's bar, in order. Only rich ones: greys and muddy tones are left out. */
export const COLOUR_BAR = [
  "#6E1636", "#A3122F", "#D7263D", "#F0593E", "#AF390A", "#E8792B", "#C8A044", "#F2C230", "#9BBF3B", "#2E9E4F",
  "#0E6B47", "#0A7F78", "#1FB5B5", "#4FA8E8", "#1F4FC8", "#14284F", "#4A2494", "#8E4FD0", "#CDB0EA", "#7A2380",
  "#D6257F", "#F2659F", "#F0BBCB", "#D99A8B", "#E6CF9C",
];

/** The colour at a place on the bar, from 0 to 1: the same blend the browser paints. */
export function barColour(at: number): string {
  const x = Math.min(1, Math.max(0, at)) * (COLOUR_BAR.length - 1);
  const i = Math.min(COLOUR_BAR.length - 2, Math.floor(x));
  const a = hexToRgb(COLOUR_BAR[i]);
  const b = hexToRgb(COLOUR_BAR[i + 1]);
  const mix = (n: 0 | 1 | 2) => a[n] + (b[n] - a[n]) * (x - i);
  return rgbToHex(mix(0), mix(1), mix(2));
}

/** The place on the bar nearest to a colour. */
export function barSpot(hex: string): number {
  const want = hexToRgb(hex);
  const steps = (COLOUR_BAR.length - 1) * 20;
  let best = 0;
  let gap = Infinity;
  for (let i = 0; i <= steps; i++) {
    const c = hexToRgb(barColour(i / steps));
    const d = Math.hypot(c[0] - want[0], c[1] - want[1], c[2] - want[2]);
    if (d < gap) [best, gap] = [i / steps, d];
  }
  return best;
}
