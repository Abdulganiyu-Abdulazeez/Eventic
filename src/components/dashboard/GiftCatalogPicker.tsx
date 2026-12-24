"use client";

import { useMemo, useState } from "react";
import { Check, Flame, Search, Sparkles, X } from "lucide-react";
import {
  GIFT_CATALOG,
  getCatalogImageUrl,
  getDefaultGiftsForEventType,
  type GiftCatalogCategory,
} from "@/lib/gift-catalog";
import { formatNgn, type EventType, type GiftItem } from "@/lib/types";

interface GiftCatalogPickerProps {
  open: boolean;
  onClose: () => void;
  eventSlug: string;
  eventType: EventType;
  existingGifts: GiftItem[];
  accentColor: string;
  accentOnText: string;
  borderColor: string;
  onAdded: (count: number) => void;
}

type Filter = "recommended" | "viral" | "all" | GiftCatalogCategory;

const CATEGORIES: GiftCatalogCategory[] = [
  "Kitchen",
  "Home",
  "Tech",
  "Fashion & Beauty",
  "Experiences",
  "Party Favourites",
  "Baby",
  "Study & Work",
];

export function GiftCatalogPicker({
  open,
  onClose,
  eventSlug,
  eventType,
  existingGifts,
  accentColor,
  accentOnText,
  borderColor,
  onAdded,
}: GiftCatalogPickerProps) {
  const [filter, setFilter] = useState<Filter>("recommended");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const existingTitles = useMemo(
    () => new Set(existingGifts.map((g) => g.title.trim().toLowerCase())),
    [existingGifts]
  );

  const recommendedIds = useMemo(
    () => new Set(getDefaultGiftsForEventType(eventType).map((g) => g.id)),
    [eventType]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GIFT_CATALOG.filter((item) => {
      if (filter === "recommended" && !recommendedIds.has(item.id)) return false;
      if (filter === "viral" && !item.viral) return false;
      if (
        filter !== "recommended" &&
        filter !== "viral" &&
        filter !== "all" &&
        item.category !== filter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [filter, query, recommendedIds]);

  if (!open) return null;

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function selectAllVisible() {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const item of visible) {
        if (!existingTitles.has(item.title.toLowerCase())) next.add(item.id);
      }
      return next;
    });
  }

  async function handleAdd() {
    if (selected.size === 0) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/events/${eventSlug}/gifts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ catalogIds: Array.from(selected) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Could not add gifts. Please try again.");
      }
      const count = Array.isArray(data.gifts) ? data.gifts.length : 0;
      setSelected(new Set());
      onAdded(count);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add gifts.");
    } finally {
      setBusy(false);
    }
  }

  const chips: Array<{ id: Filter; label: string }> = [
    { id: "recommended", label: "Recommended for this event" },
    { id: "viral", label: "Viral picks" },
    { id: "all", label: "All gifts" },
    ...CATEGORIES.map((c) => ({ id: c as Filter, label: c })),
  ];

  return (
    <div
      className="mk-dialog-veil fixed inset-0 z-[66] flex items-end justify-center p-0 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Gift catalog"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-3xl bg-[var(--ui-panel)] shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b px-6 py-5" style={{ borderColor }}>
          <div>
            <p className="text-xs font-bold" style={{ color: accentColor }}>
              Eventic Gift Catalog
            </p>
            <h2 className="mt-1 font-display text-2xl font-semibold">Pick gifts to add</h2>
            <p className="mt-1 text-[13px] text-[var(--ui-muted)]">
              {GIFT_CATALOG.length} ready-made gift ideas with pictures included. Select as many as you like.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 mk-press hover:bg-white/10"
            aria-label="Close gift catalog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3 border-b px-6 py-4" style={{ borderColor }}>
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ui-muted)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search gifts (e.g. air fryer, perfume, speaker)"
              className="w-full rounded-full border py-2.5 pl-10 pr-4 text-sm outline-none"
              style={{ borderColor }}
            />
          </label>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {chips.map((chip) => {
              const active = filter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setFilter(chip.id)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border px-3.5 py-1.5 text-[13px] font-bold mk-press"
                  style={
                    active
                      ? { backgroundColor: accentColor, color: accentOnText, borderColor: accentColor }
                      : { borderColor }
                  }
                >
                  {chip.id === "viral" && <Flame className="h-3.5 w-3.5" />}
                  {chip.id === "recommended" && <Sparkles className="h-3.5 w-3.5" />}
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {visible.length === 0 ? (
            <p className="py-10 text-center text-sm text-[var(--ui-muted)]">No gifts match your search.</p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {visible.map((item) => {
                const already = existingTitles.has(item.title.toLowerCase());
                const isSelected = selected.has(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={already}
                    onClick={() => toggle(item.id)}
                    aria-pressed={isSelected}
                    className="group relative flex flex-col overflow-hidden rounded-2xl border text-left mk-press disabled:cursor-not-allowed disabled:opacity-50"
                    style={{
                      borderColor: isSelected ? accentColor : borderColor,
                      boxShadow: isSelected ? `0 0 0 2px ${accentColor}` : undefined,
                    }}
                  >
                    <img
                      src={getCatalogImageUrl(item)}
                      alt={item.title}
                      className="aspect-[4/3] w-full object-cover"
                      loading="lazy"
                    />
                    <span
                      className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full border-2 border-[var(--ui-line)] shadow"
                      style={{ backgroundColor: isSelected ? accentColor : "rgba(255,255,255,0.85)" }}
                    >
                      {isSelected && <Check className="h-3.5 w-3.5" style={{ color: accentOnText }} />}
                    </span>
                    {item.viral && (
                      <span className="absolute left-2 top-2 inline-flex items-center gap-0.5 rounded-full bg-black/70 px-2 py-0.5 text-xs font-bold text-white">
                        <Flame className="h-3 w-3" /> Viral
                      </span>
                    )}
                    <div className="p-3">
                      <p className="text-sm font-bold leading-tight">{item.title}</p>
                      <p className="mt-0.5 text-xs text-[var(--ui-muted)]">{item.category}</p>
                      <p className="mt-1 text-[13px] font-bold">
                        {already ? "Already on your wishlist" : `≈ ${formatNgn(item.estimatedPriceNgn)}`}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div
          className="flex flex-wrap items-center justify-between gap-3 border-t px-6 py-4"
          style={{ borderColor }}
        >
          <div className="flex items-center gap-3 text-[13px]">
            <button type="button" onClick={selectAllVisible} className="font-bold underline">
              Select all shown
            </button>
            {selected.size > 0 && (
              <button type="button" onClick={() => setSelected(new Set())} className="text-[var(--ui-muted)] underline">
                Clear
              </button>
            )}
            {error && <span className="font-semibold text-red-200">{error}</span>}
          </div>
          <button
            type="button"
            onClick={handleAdd}
            disabled={busy || selected.size === 0}
            className="rounded-full px-6 py-2.5 text-sm font-bold mk-press hover:opacity-90 disabled:opacity-50"
            style={{ backgroundColor: accentColor, color: accentOnText }}
          >
            {busy
              ? "Adding..."
              : selected.size === 0
              ? "Select gifts to add"
              : `Add ${selected.size} gift${selected.size === 1 ? "" : "s"} to wishlist`}
          </button>
        </div>
      </div>
    </div>
  );
}
