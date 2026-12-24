"use client";

import { useState } from "react";
import { ImagePlus, RotateCcw, Trash2 } from "lucide-react";
import type { EventRecord } from "@/lib/types";
import {
  FLYER_STYLES,
  realImage,
  resolveFlyer,
  type EventFlyer,
  type FlyerStyle,
  type ResolvedDesign,
  type TemplateId,
} from "@/lib/event-design";
import { FlyerArt, MainPicture, type FlyerShape } from "@/components/event/Flyer";
import { ArchDefs } from "@/components/event/ornaments";
import { HoldToConfirm, TabPills, type PillItem } from "@/components/motion/kit";

const FRAME: Record<TemplateId, { shape: FlyerShape; cls: string }> = {
  velvet: { shape: "full", cls: "aspect-[4/5] rounded-[24px]" },
  loom: { shape: "banner", cls: "aspect-[4/3]" },
  mihrab: { shape: "arch", cls: "aspect-[2/2.75] [clip-path:url(#ev-arch)]" },
  garden: { shape: "oval", cls: "aspect-[4/5.2] rounded-[50%]" },
  carnival: { shape: "card", cls: "aspect-[4/4.7] -rotate-3 rounded-[28px] border-8 border-[var(--ui-ink)]" },
};
const STYLE_LABEL: Record<FlyerStyle, string> = {
  initials: "Initials",
  date: "Date",
  words: "A phrase",
  names: "Names",
};
const SOURCES: PillItem<"flyer" | "photo">[] = [
  { id: "flyer", label: "Text flyer" },
  { id: "photo", label: "My own picture" },
];
const FITS: PillItem<"fill" | "whole">[] = [
  { id: "fill", label: "Fill the frame" },
  { id: "whole", label: "Show all of it" },
];

export function MainPictureEditor({
  event,
  draft,
  busy,
  uploading,
  setUploading,
  onFlyer,
  change,
  notify,
}: {
  event: EventRecord;
  draft: ResolvedDesign;
  busy: boolean;
  uploading: boolean;
  setUploading: (v: boolean) => void;
  onFlyer: (f: EventFlyer) => void;
  change: (patch: Partial<ResolvedDesign>, key: string, message: string, heroImageUrl?: string) => Promise<void>;
  notify: (msg: string) => void;
}) {
  const own = realImage(event.heroImageUrl);
  const [source, setSource] = useState<"flyer" | "photo">(own && draft.mainPicture === "photo" ? "photo" : "flyer");
  const flyer = resolveFlyer(event, draft.flyer, draft.template);
  const frame = FRAME[draft.template];
  const edit = (patch: EventFlyer) => onFlyer({ ...draft.flyer, ...patch });

  async function upload(file?: File) {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/uploads", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      await change({ mainPicture: "photo" }, "picture", "Your picture is on your site.", data.url);
    } catch (err) {
      notify(err instanceof Error && err.message ? err.message : "That picture did not upload. Try again.");
    } finally {
      setUploading(false);
    }
  }

  const field = (key: "top" | "main" | "foot", label: string, max: number) => (
    <label className="block text-[13px] font-semibold text-[var(--ui-muted)]">
      {label}
      <input
        maxLength={max}
        value={draft.flyer[key] ?? ""}
        placeholder={flyer.auto[key]?.replace(/\n/g, " ") || "Leave empty"}
        onChange={(e) => edit({ [key]: e.target.value || undefined })}
        className="mt-1.5 w-full rounded-xl border px-3.5 py-3 text-base"
      />
    </label>
  );

  return (
    <section className="dk-card p-5 sm:p-7">
      <ArchDefs />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl">Main picture</h2>
          <p className="mt-1 max-w-[52ch] text-sm text-[var(--ui-muted)]">
            No photo needed. We made this flyer from your names, date and colours. Change the words, or use a
            picture or flyer of your own.
          </p>
        </div>
        <TabPills
          label="What guests see"
          className="gap-1 rounded-full bg-[var(--ui-deep)] p-1"
          items={SOURCES}
          active={source}
          onChange={(v) => {
            setSource(v);
            if (own && draft.mainPicture !== v) {
              change({ mainPicture: v }, "picture", v === "flyer" ? "Guests now see your text flyer." : "Guests now see your picture.");
            }
          }}
        />
      </div>

      <div className="mt-6 grid items-center gap-8 md:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
        <div className="relative mx-auto w-full max-w-[300px]">
          <MainPicture
            event={{ ...event, design: draft }}
            template={draft.template}
            shape={frame.shape}
            uid="editor"
            flyer={source === "flyer" ? draft.flyer : undefined}
            className={`w-full overflow-hidden ${frame.cls}`}
          />
          {draft.template === "velvet" && (
            // On the site, the names sit over the lower half of this picture
            <div className="absolute inset-x-0 bottom-0 rounded-b-[24px] bg-gradient-to-t from-[var(--ui-deep)] from-40% to-transparent px-4 pb-8 pt-20 text-center font-[Bodoni_Moda] text-3xl leading-tight">
              {event.celebrantNames}
            </div>
          )}
        </div>

        {source === "flyer" ? (
          <div className="space-y-5">
            <div>
              <p className="text-[13px] font-semibold text-[var(--ui-muted)]">Big words</p>
              <TabPills
                label="Big words"
                className="mt-1.5 flex-wrap gap-1 rounded-3xl bg-[var(--ui-deep)] p-1"
                items={FLYER_STYLES.map((id) => ({ id, label: STYLE_LABEL[id] }))}
                active={flyer.style}
                onChange={(style) => onFlyer({ look: draft.flyer.look, style })}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {field("top", "Small line above", 60)}
              {field("foot", "Small line below", 60)}
              <div className="sm:col-span-2">{field("main", "Or type your own big words", 90)}</div>
            </div>
            <div>
              <p className="text-[13px] font-semibold text-[var(--ui-muted)]">Background</p>
              <div className="mt-1.5 flex flex-wrap gap-3">
                {[0, 1, 2, 3].map((look) => (
                  <button
                    key={look}
                    type="button"
                    aria-label={`Background ${look + 1}`}
                    aria-pressed={flyer.look === look}
                    onClick={() => edit({ look })}
                    className="mk-press h-20 w-16 overflow-hidden rounded-2xl outline-offset-2 aria-pressed:outline aria-pressed:outline-[3px] aria-pressed:outline-[var(--ui-accent)]"
                  >
                    <FlyerArt bare template={draft.template} uid={`look-${look}`} look={look} main="" className="h-full w-full" />
                  </button>
                ))}
              </div>
            </div>
            {Object.values(draft.flyer).some((v) => v !== undefined) && (
              <button type="button" className="dk-btn dk-btn-quiet mk-press" onClick={() => onFlyer({})}>
                <RotateCcw className="h-4 w-4" />
                Go back to the first design
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            {own ? (
              <div>
                <p className="text-[13px] font-semibold text-[var(--ui-muted)]">How it sits</p>
                <TabPills
                  label="How the picture sits"
                  className="mt-1.5 gap-1 rounded-full bg-[var(--ui-deep)] p-1"
                  items={FITS}
                  active={draft.photoFit}
                  onChange={(photoFit) => change({ photoFit }, "picture", "Saved.")}
                />
                <p className="mt-2 text-sm text-[var(--ui-muted)]">
                  Choose “Show all of it” if you uploaded a designed flyer, so no words are cut off.
                </p>
              </div>
            ) : (
              <p className="dk-well p-5 text-sm text-[var(--ui-muted)]">
                One picture is enough: a flyer, a family crest or a photo. Until you add one, guests keep seeing your
                text flyer.
              </p>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <label className="dk-btn mk-press">
                <ImagePlus className="h-4 w-4" />
                {uploading ? "Uploading" : own ? "Change picture" : "Add a picture"}
                <input
                  type="file"
                  accept="image/*"
                  disabled={busy}
                  className="sr-only"
                  onChange={(e) => {
                    upload(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
              {own && (
                <HoldToConfirm
                  className="dk-hold"
                  onConfirm={async () => {
                    await change({ mainPicture: "photo" }, "picture", "Picture removed. Your text flyer is back.", "");
                    setSource("flyer");
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                  Hold to remove
                </HoldToConfirm>
              )}
            </div>
            <p className="text-sm text-[var(--ui-muted)]">Up to 5MB.</p>
          </div>
        )}
      </div>
    </section>
  );
}
