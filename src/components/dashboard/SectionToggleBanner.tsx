"use client";

import { SquashToggle } from "@/components/motion/kit";

interface SectionToggleBannerProps {
  title: string;
  description: string;
  enabled: boolean;
  busy?: boolean;
  onToggle: () => void;
}

export function SectionToggleBanner({ title, description, enabled, busy = false, onToggle }: SectionToggleBannerProps) {
  return (
    <div className="dk-card flex items-center justify-between gap-4 px-5 py-4">
      <div className="min-w-0">
        <p className="font-bold">
          {title}
          <span className={`ml-2 text-[13px] font-semibold ${enabled ? "text-[var(--ui-accent)]" : "text-[var(--ui-muted)]"}`}>
            {enabled ? "Showing to guests" : "Hidden"}
          </span>
        </p>
        <p className="mt-0.5 text-[13px] text-[var(--ui-muted)]">{description}</p>
      </div>
      <SquashToggle checked={enabled} disabled={busy} onChange={onToggle} label={title} />
    </div>
  );
}
