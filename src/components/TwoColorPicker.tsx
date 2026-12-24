"use client";

import type { EventType } from "@/lib/types";
import {
  CURATED_COLOR_PAIRS,
  deriveEventPalette,
  getCursorEffectForEventType,
} from "@/lib/theme-engine";

interface TwoColorPickerProps {
  primaryColor: string;
  secondaryColor: string;
  eventType: EventType;
  onChange: (primary: string, secondary: string) => void;
}

export function TwoColorPicker({
  primaryColor,
  secondaryColor,
  eventType,
  onChange,
}: TwoColorPickerProps) {
  const palette = deriveEventPalette(primaryColor, secondaryColor);
  const cursorMeta = getCursorEffectForEventType(eventType);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex items-center justify-between rounded-2xl border border-[var(--ui-line)] bg-[var(--ui-panel)] p-3.5">
          <div>
            <span className="block text-xs font-bold opacity-60">
              Event Colour 1
            </span>
            <span className="mt-0.5 block font-mono text-[13px] font-semibold">
              {primaryColor.toUpperCase()}
            </span>
          </div>
          <input
            type="color"
            value={primaryColor}
            onChange={(e) => onChange(e.target.value.toUpperCase(), secondaryColor)}
            aria-label="Pick event colour 1"
            className="h-10 w-12 cursor-pointer rounded-lg border-0 bg-transparent"
          />
        </label>

        <label className="flex items-center justify-between rounded-2xl border border-[var(--ui-line)] bg-[var(--ui-panel)] p-3.5">
          <div>
            <span className="block text-xs font-bold opacity-60">
              Event Colour 2
            </span>
            <span className="mt-0.5 block font-mono text-[13px] font-semibold">
              {secondaryColor.toUpperCase()}
            </span>
          </div>
          <input
            type="color"
            value={secondaryColor}
            onChange={(e) => onChange(primaryColor, e.target.value.toUpperCase())}
            aria-label="Pick event colour 2"
            className="h-10 w-12 cursor-pointer rounded-lg border-0 bg-transparent"
          />
        </label>
      </div>

      {/* Quick curated pairs */}
      <div>
        <p className="text-xs font-bold opacity-60">
          Or pick a colour pair
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {CURATED_COLOR_PAIRS.map((pair) => {
            const active =
              pair.primary.toUpperCase() === primaryColor.toUpperCase() &&
              pair.secondary.toUpperCase() === secondaryColor.toUpperCase();
            return (
              <button
                key={pair.name}
                type="button"
                onClick={() => onChange(pair.primary, pair.secondary)}
                className="flex items-center gap-2 rounded-xl border bg-[var(--ui-panel)] px-2.5 py-2 text-left text-xs font-semibold mk-press"
                style={{
                  borderColor: active ? palette.accent : "rgba(0,0,0,0.12)",
                  boxShadow: active ? `0 0 0 1px ${palette.accent}` : undefined,
                }}
              >
                <span className="flex shrink-0 -space-x-1">
                  <span
                    className="h-4 w-4 rounded-full border border-[var(--ui-line)]"
                    style={{ backgroundColor: pair.primary }}
                  />
                  <span
                    className="h-4 w-4 rounded-full border border-[var(--ui-line)]"
                    style={{ backgroundColor: pair.secondary }}
                  />
                </span>
                <span className="truncate">{pair.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live derived variation preview */}
      <div
        className="rounded-2xl border p-4 transition-colors"
        style={{
          backgroundColor: palette.bg,
          borderColor: palette.border,
          color: palette.ink,
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p
              className="text-xs font-bold"
              style={{ color: palette.accent }}
            >
              Auto-balanced Theme &amp; Cursor
            </p>
            <p className="mt-0.5 text-[13px]" style={{ color: palette.muted }}>
              Cursor trail for <strong className="capitalize">{eventType}</strong>:{" "}
              <strong>{cursorMeta.label}</strong>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className="rounded-full px-3 py-1 text-xs font-bold"
              style={{
                backgroundColor: palette.accent,
                color: palette.accentOnText,
              }}
            >
              Main button
            </span>
            <span
              className="rounded-full px-3 py-1 text-xs font-bold"
              style={{
                backgroundColor: palette.secondaryDeep,
                color: "#fff",
              }}
            >
              Second colour
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
