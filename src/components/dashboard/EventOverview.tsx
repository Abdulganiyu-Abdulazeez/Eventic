"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowUpRight, Check, Copy, ExternalLink, Trash2, UserPlus } from "lucide-react";
import { formatNgn, type EventCoordinator, type FullEventBundle, type PlanTier } from "@/lib/types";
import {
  WALL_COPY,
  getTemplate,
  templatesFor,
  type ResolvedDesign,
  EVENT_TIME_ZONE,
} from "@/lib/event-design";
import { getTierEntitlements, TIER_LABELS } from "@/lib/plan-tiers";
import {
  CountUp,
  HoldToConfirm,
  LiquidHeart,
  Magnetic,
  ProgressButton,
} from "@/components/motion/kit";
import { MainPicture } from "@/components/event/Flyer";
import { Domes } from "@/components/event/ornaments";
import { TemplateArt, TemplateFonts } from "./TemplatePreview";

const at = (i: number) => ({ "--i": i }) as CSSProperties;

function timeLeft(iso: string, now: number) {
  const s = Math.floor((new Date(iso).getTime() - now) / 1000);
  if (s <= 0) return null;
  return { d: Math.floor(s / 86400), h: Math.floor(s / 3600) % 24, m: Math.floor(s / 60) % 60 };
}

export function EventOverview({
  bundle,
  design,
  totalSeats,
  checkedIn,
  paidCash,
  pledgedCash,
  outfitRevenue,
  coordinators,
  isOwner,
  copied,
  upgradeCost,
  coordForm,
  go,
  onCopy,
  onPublish,
  onUpgrade,
}: {
  bundle: FullEventBundle;
  design: ResolvedDesign;
  totalSeats: number;
  checkedIn: number;
  paidCash: number;
  pledgedCash: number;
  outfitRevenue: number;
  coordinators: EventCoordinator[];
  isOwner: boolean;
  copied: boolean;
  upgradeCost: { royal: number; grand: number };
  coordForm: {
    name: string;
    email: string;
    busy: boolean;
    setName: (v: string) => void;
    setEmail: (v: string) => void;
    submit: (e: React.FormEvent) => void;
    remove: (id: string) => void;
  };
  go: (tab: "design" | "details" | "guests" | "gifts" | "cash" | "outfits") => void;
  onCopy: () => void;
  onPublish: () => void;
  onUpgrade: (tier?: PlanTier) => void;
}) {
  const { event } = bundle;
  const tier = getTierEntitlements(event.planTier);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const left = now === null ? null : timeLeft(event.eventDate, now);
  const fill = event.guestCapacity > 0 ? totalSeats / event.guestCapacity : 0;
  const duas = (bundle.duas ?? []).filter((d) => !d.isHidden);
  const copy = WALL_COPY[design.wallWord];

  const todo: Array<{ done: boolean; label: string; run: () => void }> = [
    { done: bundle.schedule.length > 0, label: "Write the order of events", run: () => go("details") },
    { done: Boolean(event.design?.flyer || event.design?.mainPicture), label: "Check your flyer or add a picture", run: () => go("design") },
    { done: design.prayers.length > 0, label: `Choose your opening ${copy.one}`, run: () => go("design") },
    { done: bundle.gifts.length > 0, label: "Start the gift list", run: () => go("gifts") },
    { done: Boolean(event.bankDetails?.subaccountCode), label: "Add your account for gifts and outfits", run: () => go("details") },
    { done: event.isPublished, label: "Publish the site", run: onPublish },
  ];
  const remaining = todo.filter((t) => !t.done);

  const list = (title: string, action: string, run: () => void, i: number, rows: ReactNode, empty: string, has: boolean) => (
    <section className="dk-card p-5 sm:p-6 md:col-span-4" style={at(i)}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-xl">{title}</h3>
        <button type="button" onClick={run} className="min-h-[40px] text-sm font-semibold text-[var(--ui-accent)] underline-offset-4 hover:underline">
          {action}
        </button>
      </div>
      <div className="mt-2">{has ? rows : <p className="py-4 text-sm text-[var(--ui-muted)]">{empty}</p>}</div>
    </section>
  );

  return (
    <div className="dk-bento">
      <TemplateFonts />
      <section className="dk-stage md:col-span-8" style={at(0)}>
        <MainPicture bare event={event} template={design.template} shape="full" uid="stage" className="dk-stage-photo" />
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="min-w-0">
            <h2 className="font-display" style={{ "--n": Math.max(...event.celebrantNames.split(/\s+/).map((w) => w.length)) } as React.CSSProperties}>{event.celebrantNames}</h2>
            <p className="mt-3 text-[15px]">
              {new Date(event.eventDate).toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: EVENT_TIME_ZONE })}
              , {event.venueName}
            </p>
          </div>
          <div className="dk-days" aria-live="off">
            {left ? (
              <>
                <b className="font-display"><CountUp value={left.d} /></b> days
                <b className="font-display">{left.h}</b> hrs
                <b className="font-display">{left.m}</b> min
              </>
            ) : (
              now !== null && <b className="font-display">{event.isPublished ? "It happened" : "Date passed"}</b>
            )}
          </div>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Magnetic>
            <a href={`/${event.slug}`} target="_blank" rel="noreferrer" className="dk-btn mk-press">
              <span className="mag-label">
                Open the site
                <ExternalLink className="h-4 w-4" />
              </span>
            </a>
          </Magnetic>
          <Magnetic>
            <button type="button" onClick={onCopy} className="dk-btn mk-press !bg-[var(--ui-ink)] !text-[var(--ui-deep)]">
              <span className="mag-label">
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? "Link copied" : "Copy guest link"}
              </span>
            </button>
          </Magnetic>
        </div>
      </section>

      <button type="button" onClick={() => go("guests")} className="dk-seats mk-press md:col-span-4" style={at(1)}>
        <LiquidHeart value={Math.max(0.04, Math.min(1, fill))} size={212}>
          <strong className="font-display">
            <CountUp value={totalSeats} />
          </strong>
        </LiquidHeart>
        <span className="text-lg font-semibold">
          seats taken of {event.guestCapacity.toLocaleString("en-NG")}
        </span>
        <span className="text-sm text-[var(--ui-muted)]">
          {checkedIn > 0 ? `${checkedIn} already checked in` : "Nobody checked in yet"}
        </span>
      </button>

      <button type="button" onClick={() => go("cash")} className="mk-press rounded-[28px] bg-[var(--ui-accent)] p-6 text-left text-[var(--ui-on-accent)] md:col-span-5" style={at(2)}>
        <span className="font-semibold">Gift contributions</span>
        <span className="dk-num mt-2 block font-display"><CountUp value={paidCash} format={formatNgn} /></span>
        <span className="mt-2 block text-sm">{formatNgn(pledgedCash)} more promised</span>
      </button>
      <button type="button" onClick={() => go("gifts")} className={`mk-press dk-card p-6 text-left ${tier.canUseAsoEbi ? "md:col-span-3" : "md:col-span-7"}`} style={at(3)}>
        <span className="font-semibold">Gifts pledged</span>
        <span className="dk-num mt-2 block font-display"><CountUp value={bundle.pledges.length} /></span>
        <span className="mt-2 block text-sm text-[var(--ui-muted)]">from a list of {bundle.gifts.length}</span>
      </button>
      {tier.canUseAsoEbi && (
        <button type="button" onClick={() => go("outfits")} className="mk-press rounded-[28px] bg-[var(--ui-alt)] p-6 text-left md:col-span-4" style={at(4)}>
          <span className="font-semibold">Outfit sales</span>
          <span className="dk-num mt-2 block font-display"><CountUp value={outfitRevenue} format={formatNgn} /></span>
          <span className="mt-2 block text-sm text-[var(--ui-muted)]">{bundle.outfitOrders.length} orders</span>
        </button>
      )}

      <section className={`dk-card p-5 sm:p-6 ${remaining.length ? "md:col-span-7" : "md:col-span-12"}`} style={at(5)}>
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-display text-xl">Your site wears {getTemplate(design.template, design.tradition).name}</h3>
          <button type="button" onClick={() => go("design")} className="dk-btn mk-press">Change design</button>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {templatesFor(design.tradition).map((t) => (
            <button key={t.id} type="button" onClick={() => go("design")} className="tp mk-press" data-on={t.id === design.template} aria-label={`${t.name} template`}>
              <Domes.Provider value={design.tradition === "muslim"}>
                <TemplateArt id={t.id} uid={`ov-${t.id}`} name={t.name.split(" ").pop()!} />
              </Domes.Provider>
              <span className="tp-ring" />
            </button>
          ))}
        </div>
      </section>

      {remaining.length > 0 && (
        <section className="dk-card p-5 sm:p-6 md:col-span-5" style={at(6)}>
          <h3 className="font-display text-xl">{remaining.length === 1 ? "One thing left" : `${remaining.length} things left to finish`}</h3>
          <div className="mt-2">
            {remaining.slice(0, 4).map((t) => (
              <button key={t.label} type="button" onClick={t.run} className="dk-row mk-press w-full text-left font-semibold">
                {t.label}
                <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--ui-accent)]" />
              </button>
            ))}
          </div>
        </section>
      )}

      {list("Latest guests", "See all", () => go("guests"), 7,
        bundle.rsvps.slice(0, 4).map((r) => (
          <div key={r.id} className="dk-row">
            <div className="min-w-0">
              <p className="truncate font-semibold">{r.guestName}</p>
              <p className="text-[13px] text-[var(--ui-muted)]">{r.guestsCount} {r.guestsCount === 1 ? "seat" : "seats"}, {r.partySide}</p>
            </div>
            <span className="text-sm font-semibold text-[var(--ui-accent)]">{r.accessCode}</span>
          </div>
        )),
        "Nobody has booked yet. Copy your guest link and send it out.", bundle.rsvps.length > 0)}
      {list("Latest gifts", "See all", () => go("gifts"), 8,
        <>
          {bundle.pledges.slice(0, 2).map((p) => (
            <div key={p.id} className="dk-row">
              <div className="min-w-0">
                <p className="truncate font-semibold">{p.giftTitle}</p>
                <p className="text-[13px] text-[var(--ui-muted)]">{p.guestName}</p>
              </div>
              <span className="text-sm font-semibold text-[var(--ui-accent)]">{p.amountNgn > 0 ? formatNgn(p.amountNgn) : "Bringing it"}</span>
            </div>
          ))}
          {bundle.cashGifts.slice(0, 2).map((c) => (
            <div key={c.id} className="dk-row">
              <div className="min-w-0">
                <p className="truncate font-semibold">{c.guestName}</p>
                <p className="text-[13px] text-[var(--ui-muted)]">{c.paymentStatus === "paid" ? "Contribution, paid" : "Contribution, promised"}</p>
              </div>
              <span className="text-sm font-semibold text-[var(--ui-accent)]">{formatNgn(c.amountNgn)}</span>
            </div>
          ))}
        </>,
        "No gifts yet.", bundle.pledges.length + bundle.cashGifts.length > 0)}
      {list(`Latest ${copy.many}`, "Manage", () => go("design"), 9,
        duas.slice(0, 3).map((d) => (
          <div key={d.id} className="dk-row !items-start">
            <div className="min-w-0">
              <p dir="auto" className="line-clamp-2">{d.message}</p>
              <p className="mt-1 text-[13px] text-[var(--ui-muted)]">{d.guestName}</p>
            </div>
            <span className="flex items-center gap-1 text-sm font-semibold"><LiquidHeart value={d.ameenCount ? 0.65 : 0.05} size={24} />{d.ameenCount}</span>
          </div>
        )),
        `No ${copy.many} yet. They will show up here first.`, duas.length > 0)}

      <section className={`dk-card p-5 sm:p-6 ${tier.canInviteCoordinators ? "md:col-span-5" : "md:col-span-12"}`} style={at(10)}>
        <h3 className="font-display text-xl">{TIER_LABELS[event.planTier]} plan</h3>
        <ul className="mt-2 text-sm">
          {([
            ["Matching outfits", tier.canUseAsoEbi, "Popular"],
            ["Opening scene and your own music", tier.canUseWelcomeCurtain, "Popular"],
            ["Particles and themed cursor", tier.canUseMotionEffects, "Grand"],
            ["Guest list export and co-hosts", tier.canExportRsvpCsv, "Grand"],
          ] as Array<[string, boolean, string]>).map(([label, on, needs]) => (
            <li key={label} className="dk-row">
              {label}
              <span className={on ? "font-semibold text-[var(--ui-accent)]" : "text-[var(--ui-muted)]"}>{on ? "Included" : `On ${needs}`}</span>
            </li>
          ))}
        </ul>
        {event.planTier !== "grand" && (
          <div className="mt-4 flex flex-wrap gap-2">
            {event.planTier === "celebration" && (
              <button type="button" className="dk-btn dk-btn-quiet mk-press" onClick={() => onUpgrade("royal")}>
                Popular, {formatNgn(upgradeCost.royal)} more
              </button>
            )}
            <button type="button" className="dk-btn mk-press" onClick={() => onUpgrade("grand")}>
              Upgrade to Grand, {formatNgn(upgradeCost.grand)} more
            </button>
          </div>
        )}
      </section>

      {tier.canInviteCoordinators && (
        <section className="dk-card p-5 sm:p-6 md:col-span-7" style={at(11)}>
          <h3 className="font-display text-xl">Co-hosts</h3>
          <p className="mt-1 text-sm text-[var(--ui-muted)]">
            Add family or a planner by email. When they sign in with it, this event is waiting for them.
          </p>
          {isOwner && (
            <form onSubmit={coordForm.submit} className="mt-4 flex flex-wrap gap-2">
              <input value={coordForm.name} onChange={(e) => coordForm.setName(e.target.value)} placeholder="Name" aria-label="Co-host name" className="min-w-0 flex-1 basis-36 rounded-xl border px-3.5 py-2.5" />
              <input required type="email" value={coordForm.email} onChange={(e) => coordForm.setEmail(e.target.value)} placeholder="planner@email.com" aria-label="Co-host email" className="min-w-0 flex-[2] basis-48 rounded-xl border px-3.5 py-2.5" />
              <ProgressButton type="submit" busy={coordForm.busy} className="dk-btn">
                <UserPlus className="h-4 w-4" />
                Add
              </ProgressButton>
            </form>
          )}
          <div className="mt-3">
            {coordinators.map((c) => (
              <div key={c.id} className="dk-row">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{c.fullName || c.email}</p>
                  <p className="truncate text-[13px] text-[var(--ui-muted)]">{c.email}</p>
                </div>
                {isOwner && (
                  <HoldToConfirm className="dk-hold" disabled={coordForm.busy} onConfirm={() => coordForm.remove(c.id)} aria-label={`Remove ${c.email}. Press and hold.`}>
                    <Trash2 className="h-4 w-4" />
                    Remove
                  </HoldToConfirm>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
