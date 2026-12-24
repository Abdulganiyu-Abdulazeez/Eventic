"use client";

import { useState } from "react";
import { BookOpen, ExternalLink, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import type { FullEventBundle } from "@/lib/types";
import {
  ARABIC_FONT_HREF,
  PRAYER_PRESETS,
  TRADITIONS,
  WALL_COPY,
  getTemplate,
  templatesFor,
  type EventDesign,
  type ResolvedDesign,
  type Tradition,
  type WallWord,
} from "@/lib/event-design";
import {
  HoldToConfirm,
  LiquidHeart,
  OriginMenu,
  ProgressButton,
  SquashToggle,
  TabPills,
  type PillItem,
} from "@/components/motion/kit";
import { MainPictureEditor } from "./MainPictureEditor";
import { Domes } from "@/components/event/ornaments";
import { TemplateCard, TemplateFonts } from "./TemplatePreview";

const WORDS: PillItem<WallWord>[] = [
  { id: "duas", label: "Duas" },
  { id: "prayers", label: "Prayers" },
  { id: "blessings", label: "Blessings" },
];

export function DesignStudio({
  bundle,
  design,
  onBundle,
  notify,
}: {
  bundle: FullEventBundle;
  design: ResolvedDesign;
  onBundle: (patch: Partial<FullEventBundle>) => void;
  notify: (msg: string) => void;
}) {
  const [draft, setDraft] = useState<ResolvedDesign>(design);
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [uploading, setUploading] = useState(false);
  const { event } = bundle;
  const copy = WALL_COPY[draft.wallWord];
  const dirty =
    JSON.stringify([draft.prayers, draft.flyer]) !== JSON.stringify([design.prayers, design.flyer]);

  async function save(next: ResolvedDesign, key: string, message: string, heroImageUrl?: string): Promise<boolean> {
    setBusy(key);
    setFailed(false);
    try {
      const res = await fetch(`/api/events/${event.slug}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ design: next satisfies EventDesign, heroImageUrl }),
      });
      const data = await res.json();
      if (!res.ok || !data.bundle) throw new Error(data.error || "That did not save. Try again.");
      if (!data.bundle.event.design) {
        throw new Error("Designs cannot be saved yet: the database is missing migration 13.");
      }
      onBundle({ event: data.bundle.event });
      notify(message);
      return true;
    } catch (err) {
      setFailed(true);
      notify(err instanceof Error ? err.message : "That did not save. Try again.");
      return false;
    } finally {
      setBusy(null);
    }
  }

  /** Switches save straight away; text waits for the Save button. */
  async function change(patch: Partial<ResolvedDesign>, key: string, message: string, heroImageUrl?: string) {
    const before = draft;
    setDraft({ ...draft, ...patch });
    // Unsaved prayers and flyer text stay as drafts
    const ok = await save({ ...design, ...patch }, key, message, heroImageUrl);
    if (!ok) setDraft(before);
  }

  async function moderate(duaId: string, action: "hide" | "show" | "delete") {
    const res = await fetch(`/api/events/${event.slug}/duas`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ duaId, action }),
    }).catch(() => null);
    if (!res?.ok) return notify("That did not go through. Try again.");
    const duas = bundle.duas ?? [];
    onBundle({
      duas:
        action === "delete"
          ? duas.filter((d) => d.id !== duaId)
          : duas.map((d) => (d.id === duaId ? { ...d, isHidden: action === "hide" } : d)),
    });
    notify(action === "delete" ? "Deleted." : action === "hide" ? "Hidden from guests." : "Back on the wall.");
  }

  const presets = PRAYER_PRESETS.filter(
    (p) =>
      (draft.tradition === "muslim" ? p.tradition === "Muslim" : draft.tradition === "christian" ? p.tradition === "Christian" : true) &&
      (p.occasions === "any" || p.occasions.includes(event.eventType)) &&
      !draft.prayers.some((x) => x.id === p.id)
  );
  function pickTradition(tradition: Tradition) {
    if (tradition === draft.tradition) return;
    // The word follows the faith, unless the host chose "blessings"
    const wallWord: WallWord =
      draft.wallWord === "blessings" ? "blessings" : tradition === "muslim" ? "duas" : "prayers";
    change(
      { tradition, wallWord },
      "tradition",
      tradition !== "muslim"
        ? "Saved. Your site has no domes."
        : draft.template === "mihrab"
          ? "Saved. Your site now has domes and lanterns."
          : "Saved. Pick Mihrab below if you want the domes."
    );
  }
  const setPrayer = (i: number, patch: Partial<ResolvedDesign["prayers"][number]>) =>
    setDraft({ ...draft, prayers: draft.prayers.map((p, k) => (k === i ? { ...p, ...patch } : p)) });

  return (
    <Domes.Provider value={draft.tradition === "muslim"}>
    <div className="space-y-4">
      <TemplateFonts />
      <link rel="stylesheet" href={ARABIC_FONT_HREF} precedence="default" />

      <section className="dk-card p-5 sm:p-7">
        <h2 id="tradition" className="font-display text-3xl">What kind of celebration is it?</h2>
        <div role="group" aria-labelledby="tradition" className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {TRADITIONS.map((t) => (
            <button
              key={t.id}
              type="button"
              className="tp tp-faith mk-press"
              data-on={draft.tradition === t.id}
              aria-pressed={draft.tradition === t.id}
              disabled={busy !== null}
              onClick={() => pickTradition(t.id)}
            >
              <b className="block text-base">{t.label}</b>
              <span className="mt-1 block text-sm text-[var(--ui-muted)]">{t.hint}</span>
              <span className="tp-ring" />
            </button>
          ))}
        </div>
      </section>

      <section className="dk-card p-5 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-3xl">Pick your template</h2>
            <p className="mt-1 text-sm text-[var(--ui-muted)]">
              Each one opens, scrolls and lays out differently. Your colours, flyer and guests carry over.
            </p>
          </div>
          <OriginMenu
            triggerLabel="Preview another template"
            triggerClassName="dk-btn dk-btn-quiet"
            trigger={
              <>
                <Eye className="h-4 w-4" />
                Preview first
              </>
            }
            items={templatesFor(draft.tradition).map((t) => ({
              label: t.name,
              icon: <ExternalLink className="h-4 w-4" />,
              href: `/${event.slug}?template=${t.id}`,
            }))}
          />
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {templatesFor(draft.tradition).map((t) => (
            <TemplateCard
              key={t.id}
              id={t.id}
              tradition={draft.tradition}
              uid={`studio-${t.id}`}
              name={event.celebrantNames}
              active={draft.template === t.id}
              busy={busy !== null}
              onPick={() =>
                draft.template !== t.id &&
                change({ template: t.id }, "template", `${getTemplate(t.id, draft.tradition).name} is now on your site.`)
              }
            />
          ))}
        </div>
      </section>

      <MainPictureEditor
        event={event}
        draft={draft}
        busy={busy !== null || uploading}
        uploading={uploading}
        setUploading={setUploading}
        onFlyer={(flyer) => setDraft({ ...draft, flyer })}
        change={change}
        notify={notify}
      />

      <section className="dk-card p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-3xl">{copy.title}</h2>
          <TabPills
            label="What to call this section"
            className="gap-1 rounded-full bg-[var(--ui-deep)] p-1"
            items={WORDS}
            active={draft.wallWord}
            onChange={(w) => change({ wallWord: w }, "word", `Guests will now leave ${WALL_COPY[w].many}.`)}
          />
        </div>

        <div className="dk-well mt-5 flex items-center justify-between gap-4 p-4">
          <p className="text-sm">
            <b className="block">{`Let guests leave ${copy.many}`}</b>
            <span className="text-[var(--ui-muted)]">They appear at once. You can hide or delete any of them below.</span>
          </p>
          <SquashToggle
            label={`Let guests leave ${copy.many}`}
            checked={draft.enableDuas}
            disabled={busy !== null}
            onChange={(v) => change({ enableDuas: v }, "duas", v ? "The wall is open." : "The wall is closed.")}
          />
        </div>

        <h3 className="mt-7 text-base font-bold">{`${copy.title} for guests to recite`}</h3>
        <p className="mt-1 text-sm text-[var(--ui-muted)]">
          {draft.enableDuas
            ? `Your page always has five. Add your own here and they come first; we fill the rest with ${copy.many} that suit your event.`
            : `Guests see only the ones you add here while the wall is closed.`}
        </p>
        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          {draft.prayers.map((p, i) => (
            <div key={p.id} className="dk-well space-y-3 p-4">
              <label className="block text-[13px] font-semibold text-[var(--ui-muted)]">
                Original words, in any script (optional)
                <textarea
                  rows={2}
                  dir="auto"
                  maxLength={500}
                  value={p.original ?? ""}
                  onChange={(e) => setPrayer(i, { original: e.target.value })}
                  className="mt-1 w-full rounded-xl border p-3 !text-xl leading-loose"
                  style={{ fontFamily: '"Amiri", inherit' }}
                />
              </label>
              <label className="block text-[13px] font-semibold text-[var(--ui-muted)]">
                Meaning, or the prayer itself
                <textarea
                  rows={2}
                  maxLength={600}
                  value={p.text}
                  onChange={(e) => setPrayer(i, { text: e.target.value })}
                  className="mt-1 w-full rounded-xl border p-3"
                />
              </label>
              <div className="flex flex-wrap items-end gap-3">
                <label className="min-w-0 flex-1 text-[13px] font-semibold text-[var(--ui-muted)]">
                  Source
                  <input
                    maxLength={120}
                    value={p.source ?? ""}
                    onChange={(e) => setPrayer(i, { source: e.target.value })}
                    className="mt-1 w-full rounded-xl border px-3 py-2.5"
                  />
                </label>
                <HoldToConfirm
                  className="dk-hold"
                  onConfirm={() => setDraft({ ...draft, prayers: draft.prayers.filter((_, k) => k !== i) })}
                >
                  <Trash2 className="h-4 w-4" />
                  Remove
                </HoldToConfirm>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {draft.prayers.length < 6 && (
            <>
              {presets.length > 0 && (
                <OriginMenu
                  align="start"
                  triggerLabel="Add a known prayer"
                  triggerClassName="dk-btn dk-btn-quiet"
                  trigger={
                    <>
                      <BookOpen className="h-4 w-4" />
                      Add a known prayer
                    </>
                  }
                  items={presets.map((p) => ({
                    label: `${p.source} (${p.tradition})`,
                    onSelect: () =>
                      setDraft((d) => ({
                        ...d,
                        prayers: [...d.prayers, { id: p.id, original: p.original, text: p.text, source: p.source }],
                      })),
                  }))}
                />
              )}
              <button
                type="button"
                className="dk-btn dk-btn-quiet mk-press"
                onClick={() =>
                  setDraft({ ...draft, prayers: [...draft.prayers, { id: `own-${Date.now()}`, text: "" }] })
                }
              >
                <Plus className="h-4 w-4" />
                Write your own
              </button>
            </>
          )}
        </div>
      </section>

      {dirty && (
        <div className="sticky bottom-4 z-30 flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-[var(--ui-ink)] p-3 pl-5 text-[var(--ui-deep)] shadow-2xl">
          <p className="text-sm font-semibold">Your changes are not saved yet.</p>
          <ProgressButton
            type="button"
            busy={busy === "content"}
            failed={failed}
            disabled={uploading}
            className="dk-btn"
            onClick={() => save(draft, "content", "Saved. Your guests can see it now.")}
          >
            Save to my site
          </ProgressButton>
        </div>
      )}

      <section className="dk-card p-5 sm:p-7">
        <h2 className="font-display text-3xl">{`From your guests (${bundle.duas?.length ?? 0})`}</h2>
        {(bundle.duas ?? []).length === 0 && (
          <p className="mt-3 text-sm text-[var(--ui-muted)]">{`No ${copy.many} yet. Share your link and they will land here.`}</p>
        )}
        <ul className="mt-3">
          {(bundle.duas ?? []).map((d) => (
            <li key={d.id} className="dk-row flex-wrap" style={{ opacity: d.isHidden ? 0.6 : 1 }}>
              <div className="min-w-0 flex-1 basis-64">
                <p dir="auto" className="break-words">{d.message}</p>
                <p className="mt-1 text-[13px] text-[var(--ui-muted)]">
                  {d.guestName}
                  {d.isAnonymous ? ", name hidden from guests" : ""}
                  {d.isHidden ? ", hidden" : ""}
                </p>
              </div>
              <span className="flex items-center gap-1.5 text-sm font-bold">
                <LiquidHeart value={d.ameenCount > 0 ? 0.65 : 0.05} size={26} />
                {d.ameenCount}
              </span>
              <button
                type="button"
                className="dk-btn dk-btn-quiet mk-press"
                onClick={() => moderate(d.id, d.isHidden ? "show" : "hide")}
              >
                {d.isHidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                {d.isHidden ? "Show" : "Hide"}
              </button>
              <HoldToConfirm className="dk-hold" onConfirm={() => moderate(d.id, "delete")}>
                <Trash2 className="h-4 w-4" />
                Delete
              </HoldToConfirm>
            </li>
          ))}
        </ul>
      </section>
    </div>
    </Domes.Provider>
  );
}
