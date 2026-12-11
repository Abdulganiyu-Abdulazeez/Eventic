"use client";

import { Eye, EyeOff } from "lucide-react";

interface SectionToggleBannerProps {
  title: string;
  description: string;
  enabled: boolean;
  busy?: boolean;
  onToggle: () => void;
  borderColor: string;
  accentColor: string;
  accentOnText: string;
}

export function SectionToggleBanner({
  title,
  description,
  enabled,
  busy = false,
  onToggle,
  borderColor,
  accentColor,
  accentOnText,
}: SectionToggleBannerProps) {
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 transition ${
        enabled ? "bg-white" : "border-amber-300 bg-amber-50/80"
      }`}
      style={enabled ? { borderColor } : undefined}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold">{title}</span>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
              enabled
                ? "bg-emerald-100 text-emerald-800"
                : "bg-amber-200/80 text-amber-950"
            }`}
          >
            {enabled ? (
              <>
                <Eye className="h-3 w-3" />
                Live on Site
              </>
            ) : (
              <>
                <EyeOff className="h-3 w-3" />
                Disabled (Hidden)
              </>
            )}
          </span>
        </div>
        <p className="mt-0.5 text-[11px] text-neutral-600">{description}</p>
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={onToggle}
        className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition disabled:opacity-60 ${
          enabled
            ? "border border-black/15 bg-white text-neutral-800 hover:bg-neutral-100"
            : "shadow-xs hover:opacity-90"
        }`}
        style={
          !enabled
            ? { backgroundColor: accentColor, color: accentOnText }
            : undefined
        }
      >
        {busy
          ? "Updating..."
          : enabled
          ? "Disable Section"
          : "Enable Section"}
      </button>
    </div>
  );
}
