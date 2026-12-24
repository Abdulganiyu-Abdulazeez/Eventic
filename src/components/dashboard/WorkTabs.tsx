"use client";

import { useState, type ReactNode } from "react";
import { Check, Download, MessageCircle, Phone, Plus, Trash2, X } from "lucide-react";
import type { FullEventBundle, GiftItem } from "@/lib/types";
import { formatNgn } from "@/lib/types";
import { realImage, type TemplateId } from "@/lib/event-design";
import { PictureOrType } from "@/components/event/Flyer";
import { OutfitCloth } from "@/components/event/ornaments";
import {
  CountUp,
  HoldToConfirm,
  LiquidHeart,
  Magnetic,
  OriginDialog,
  SearchExpand,
  SkeletonImage,
  TabPills,
  VelocityTilt,
} from "@/components/motion/kit";

type Rsvp = FullEventBundle["rsvps"][number];
type OutfitPackage = FullEventBundle["outfits"][number];

/** A button that opens its form in a dialog growing out of the press. */
export function AddSheet({
  label,
  title,
  children,
}: {
  label: string;
  title: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = `sheet-${label.replace(/\W+/g, "-")}`;
  return (
    <>
      <Magnetic>
        <button type="button" className="dk-btn mk-press" onClick={() => setOpen(true)}>
          <span className="mag-label">
            <Plus className="h-4 w-4" />
            {label}
          </span>
        </button>
      </Magnetic>
      {open && (
        <OriginDialog onClose={() => setOpen(false)} labelledBy={id} className="!max-w-2xl rounded-[28px] bg-[var(--ui-panel)] p-6 sm:p-8">
          <div className="mb-5 flex items-center justify-between gap-4">
            <h2 id={id} className="font-display text-3xl">
              {title}
            </h2>
            <button type="button" aria-label="Close" className="dk-btn dk-btn-quiet !w-11 !px-0" onClick={() => setOpen(false)}>
              <X className="h-5 w-5" />
            </button>
          </div>
          {children(() => setOpen(false))}
        </OriginDialog>
      )}
    </>
  );
}

function Progress({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <div className="dk-bar" role="img" aria-label={label}>
        <i style={{ transform: `scaleX(${Math.max(0, Math.min(1, value))})` }} />
      </div>
      <p className="mt-2 text-sm text-[var(--ui-muted)]">{label}</p>
    </div>
  );
}

/* ---------- Guests ---------- */

export function GuestsTab({
  rsvps,
  totalSeats,
  arrivedSeats,
  search,
  setSearch,
  onArrive,
  onExport,
}: {
  /** Already filtered by the search box. */
  rsvps: Rsvp[];
  totalSeats: number;
  arrivedSeats: number;
  search: string;
  setSearch: (v: string) => void;
  onArrive: (id: string) => Promise<void>;
  onExport?: () => void;
}) {
  const [show, setShow] = useState<"all" | "due" | "in">("all");
  const [pending, setPending] = useState<string | null>(null);
  const list = rsvps.filter((r) => show === "all" || (show === "in") === Boolean(r.checkedIn));

  return (
    <div className="space-y-4">
      <section className="dk-door">
        <LiquidHeart value={totalSeats ? arrivedSeats / totalSeats : 0} size={132}>
          <strong className="font-display text-4xl">
            <CountUp value={arrivedSeats} />
          </strong>
        </LiquidHeart>
        <div className="min-w-0">
          <h2 className="font-display text-3xl sm:text-4xl">
            {totalSeats === 0
              ? "No bookings yet"
              : arrivedSeats === 0
              ? `${totalSeats} ${totalSeats === 1 ? "seat" : "seats"} booked`
              : arrivedSeats >= totalSeats
              ? "Everyone is here"
              : `${totalSeats - arrivedSeats} still to come`}
          </h2>
          <p className="mt-2 text-[var(--ui-muted)]">
            {totalSeats === 0
              ? "Share your link and bookings will land here."
              : "On the day, find a guest by name or code and tap Arrived. The heart fills as they walk in."}
          </p>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabPills
          label="Which guests to show"
          className="gap-1 rounded-full bg-[var(--ui-deep)] p-1"
          active={show}
          onChange={setShow}
          items={[
            { id: "all", label: "Everyone" },
            { id: "due", label: "Expected" },
            { id: "in", label: "Arrived" },
          ]}
        />
        <div className="flex items-center gap-2">
          <SearchExpand value={search} onChange={setSearch} label="Search guests" placeholder="Name, code or phone" />
          {onExport && (
            <button type="button" onClick={onExport} className="dk-btn dk-btn-quiet mk-press">
              <Download className="h-4 w-4" />
              Download list
            </button>
          )}
        </div>
      </div>

      <ul className="dk-tickets">
        {list.map((r) => (
          <li key={r.id} className="dk-ticket" data-in={Boolean(r.checkedIn)}>
            <div className="dk-ticket-stub">
              <b className="font-display">{r.guestsCount}</b>
              <span>{r.guestsCount === 1 ? "seat" : "seats"}</span>
            </div>
            <div className="dk-ticket-main">
              <p className="font-display text-2xl leading-tight">{r.guestName}</p>
              <p className="mt-1 text-sm text-[var(--ui-muted)]">
                {r.partySide}, code <b className="text-[var(--ui-accent)]">{r.accessCode}</b>
              </p>
              {r.dietaryOrNote && <p className="mt-1.5 text-sm">{r.dietaryOrNote}</p>}
              <div className="mt-2 flex flex-wrap gap-x-5">
                <a href={`tel:${r.guestPhone}`} className="dk-link">
                  <Phone className="h-4 w-4" />
                  {r.guestPhone}
                </a>
                <a
                  href={`https://wa.me/${r.guestPhone.replace(/\D/g, "").replace(/^0/, "234")}`}
                  target="_blank"
                  rel="noreferrer"
                  className="dk-link"
                >
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp
                </a>
              </div>
            </div>
            <button
              type="button"
              aria-pressed={Boolean(r.checkedIn)}
              aria-label={`${r.guestName} has arrived`}
              disabled={pending === r.id}
              onClick={async () => {
                setPending(r.id);
                await onArrive(r.id).finally(() => setPending(null));
              }}
              className="dk-arrive mk-press"
            >
              <LiquidHeart value={r.checkedIn ? 1 : 0} size={52}>
                {r.checkedIn && <Check className="h-5 w-5 text-[var(--ui-on-accent)]" strokeWidth={3} />}
              </LiquidHeart>
              {r.checkedIn ? "Arrived" : "Mark arrived"}
            </button>
          </li>
        ))}
      </ul>
      {list.length === 0 && totalSeats > 0 && (
        <p className="dk-card p-8 text-center text-[var(--ui-muted)]">
          {search ? "No guest matches that search." : show === "in" ? "Nobody has arrived yet." : "Nobody left to expect."}
        </p>
      )}
    </div>
  );
}

/* ---------- Gifts ---------- */

export function GiftShelf({
  gifts,
  template,
  onRemove,
}: {
  gifts: GiftItem[];
  template: TemplateId;
  onRemove: (id: string) => void;
}) {
  if (!gifts.length) {
    return (
      <p className="dk-card p-10 text-center text-[var(--ui-muted)]">
        Your list is empty. Pick from the catalog, or add something of your own.
      </p>
    );
  }
  return (
    <div className="dk-shelf">
      {gifts.map((g) => (
        <VelocityTilt key={g.id} returnHome className="h-full">
          <article className="dk-item">
            <PictureOrType src={g.imageUrl} alt={g.title} word={g.category} template={template} uid={g.id} className="dk-item-pic" />
            <div className="dk-item-body">
              <div>
                <h3 className="font-display text-xl leading-tight">{g.title}</h3>
                <p className="mt-1 font-semibold text-[var(--ui-accent)]">{formatNgn(g.estimatedPriceNgn)}</p>
              </div>
              <Progress
                value={g.quantityNeeded ? g.quantityPledged / g.quantityNeeded : 0}
                label={
                  g.quantityPledged >= g.quantityNeeded
                    ? "Someone is bringing this"
                    : g.quantityPledged
                    ? `${g.quantityPledged} of ${g.quantityNeeded} pledged`
                    : "Not pledged yet"
                }
              />
              <HoldToConfirm className="dk-hold" aria-label={`Remove ${g.title}. Press and hold.`} onConfirm={() => onRemove(g.id)}>
                <Trash2 className="h-4 w-4" />
                Hold to remove
              </HoldToConfirm>
            </div>
          </article>
        </VelocityTilt>
      ))}
    </div>
  );
}

/* ---------- Outfits ---------- */

export function OutfitRack({ outfits, onRemove }: { outfits: OutfitPackage[]; onRemove: (id: string) => void }) {
  if (!outfits.length) {
    return (
      <p className="dk-card p-10 text-center text-[var(--ui-muted)]">
        No outfits yet. Add the lace, ankara or caps you want each side to wear.
      </p>
    );
  }
  return (
    <div className="dk-shelf">
      {outfits.map((o) => (
        <VelocityTilt key={o.id} returnHome className="h-full">
          <article className="dk-item">
            <div className="dk-item-pic">
              {realImage(o.imageUrl) ? (
                <SkeletonImage src={o.imageUrl} alt={o.name} className="h-full" />
              ) : (
                <OutfitCloth id={`rack-${o.id}`} name={o.name} />
              )}
            </div>
            <div className="dk-item-body">
              <div>
                <h3 className="font-display text-xl leading-tight">{o.name}</h3>
                <p className="mt-1 text-sm text-[var(--ui-muted)]">{`For ${o.audienceTag}`}</p>
                <p className="mt-1 font-semibold text-[var(--ui-accent)]">{formatNgn(o.priceNgn)}</p>
              </div>
              <Progress
                value={o.stockQuantity ? o.soldQuantity / o.stockQuantity : 0}
                label={`${o.soldQuantity} of ${o.stockQuantity} ordered`}
              />
              <HoldToConfirm className="dk-hold" aria-label={`Remove ${o.name}. Press and hold.`} onConfirm={() => onRemove(o.id)}>
                <Trash2 className="h-4 w-4" />
                Hold to remove
              </HoldToConfirm>
            </div>
          </article>
        </VelocityTilt>
      ))}
    </div>
  );
}
