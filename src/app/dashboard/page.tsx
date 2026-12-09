import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  ExternalLink,
  Plus,
  Shirt,
  Users,
  Wallet,
} from "lucide-react";
import { getCurrentSession } from "@/lib/auth";
import { listEventsForSession } from "@/lib/store";
import { formatNgn } from "@/lib/types";
import { deriveEventPalette } from "@/lib/theme-engine";
import { LogoutButton } from "@/components/LogoutButton";

export const dynamic = "force-dynamic";

export default async function DashboardOverviewPage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login?next=/dashboard");
  }

  const bundles = await listEventsForSession(session);

  const totalSeats = bundles.reduce(
    (sum, b) => sum + b.rsvps.reduce((s, r) => s + r.guestsCount, 0),
    0
  );
  const totalCashNgn = bundles.reduce(
    (sum, b) => sum + b.cashGifts.reduce((s, c) => s + c.amountNgn, 0),
    0
  );
  const totalOutfitNgn = bundles.reduce(
    (sum, b) => sum + b.outfitOrders.reduce((s, o) => s + o.totalAmountNgn, 0),
    0
  );

  return (
    <div className="min-h-screen bg-[#F6F1E7] text-[#22130C]">
      <header className="border-b border-black/10 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-4">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#22130C] font-display text-sm font-bold text-white">
                E
              </span>
              <span className="font-display text-lg font-bold">Eventic</span>
            </Link>
            <span className="hidden rounded-full bg-[#F6F1E7] px-3 py-1 text-xs font-semibold text-[#6B4A38] sm:inline-block">
              {session.fullName}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/checkout?plan=royal"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#AF390A] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#7A2707]"
            >
              <Plus className="h-4 w-4" />
              New Event
            </Link>
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#AF390A]">
              Host Account · {session.email}
            </p>
            <h1 className="mt-1 font-display text-3xl font-semibold sm:text-4xl">
              Your Events
            </h1>
          </div>
          <Link
            href="/checkout?plan=royal"
            className="inline-flex items-center gap-2 rounded-full bg-[#22130C] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#AF390A]"
          >
            <Plus className="h-4 w-4" />
            Create New Event
          </Link>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Events", value: String(bundles.length), icon: Calendar },
            { label: "Seats Booked", value: String(totalSeats), icon: Users },
            { label: "Cash Gifts", value: formatNgn(totalCashNgn), icon: Wallet },
            { label: "Outfit Orders", value: formatNgn(totalOutfitNgn), icon: Shirt },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="rounded-3xl border border-black/10 bg-white p-5"
              >
                <div className="flex items-center justify-between text-[#6B4A38]">
                  <span className="text-xs font-semibold">{stat.label}</span>
                  <Icon className="h-4 w-4 text-[#AF390A]" />
                </div>
                <p className="mt-3 font-display text-2xl font-bold">{stat.value}</p>
              </div>
            );
          })}
        </div>

        {bundles.length === 0 ? (
          <div className="mt-10 rounded-[2rem] border border-black/10 bg-white p-10 text-center">
            <h2 className="font-display text-2xl font-semibold">
              You haven&apos;t created an event yet
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#6B4A38]">
              Pick your event colours, upload your wishlist, connect your bank account for
              automatic payouts, and share one link with your guests.
            </p>
            <Link
              href="/checkout?plan=royal"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#AF390A] px-6 py-3.5 text-sm font-bold text-white hover:bg-[#7A2707]"
            >
              Create Your First Event
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {bundles.map((bundle) => {
              const p = deriveEventPalette(
                bundle.event.primaryColor,
                bundle.event.secondaryColor
              );
              const seats = bundle.rsvps.reduce((s, r) => s + r.guestsCount, 0);
              const cash = bundle.cashGifts.reduce((s, c) => s + c.amountNgn, 0);
              const outfitsSold = bundle.outfitOrders.reduce(
                (s, o) => s + o.quantity,
                0
              );
              const customGifts = bundle.gifts.filter(
                (g) => g.isCustomGuestGift
              ).length;

              return (
                <div
                  key={bundle.event.id}
                  className="flex flex-col justify-between overflow-hidden rounded-[2rem] border bg-white shadow-xs"
                  style={{ borderColor: p.border }}
                >
                  <div
                    className="h-1.5 w-full"
                    style={{
                      background: `linear-gradient(90deg, ${p.accent}, ${p.secondary})`,
                    }}
                  />
                  <div className="p-6">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider"
                          style={{
                            backgroundColor: p.accentSoft,
                            color: p.accent,
                          }}
                        >
                          {bundle.event.eventType}
                        </span>
                        <span className="flex -space-x-1">
                          <span
                            className="h-4 w-4 rounded-full border border-white"
                            style={{ backgroundColor: bundle.event.primaryColor }}
                          />
                          <span
                            className="h-4 w-4 rounded-full border border-white"
                            style={{ backgroundColor: bundle.event.secondaryColor }}
                          />
                        </span>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                          bundle.event.isPublished
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {bundle.event.isPublished ? "Live" : "Draft"}
                      </span>
                    </div>

                    <h2 className="mt-4 font-display text-2xl font-semibold">
                      {bundle.event.title}
                    </h2>
                    <p className="mt-1 text-sm" style={{ color: p.muted }}>
                      {bundle.event.venueName} · {bundle.event.city}
                    </p>
                    <p className="mt-1 font-mono text-xs" style={{ color: p.muted }}>
                      /e/{bundle.event.slug}
                    </p>

                    <div
                      className="mt-5 grid grid-cols-2 gap-3 rounded-2xl p-4 text-xs sm:grid-cols-4"
                      style={{ backgroundColor: p.bg }}
                    >
                      <div>
                        <p className="font-bold">{seats}</p>
                        <p style={{ color: p.muted }}>Seats</p>
                      </div>
                      <div>
                        <p className="font-bold">
                          {bundle.pledges.length}
                          {customGifts > 0 ? ` (+${customGifts})` : ""}
                        </p>
                        <p style={{ color: p.muted }}>Pledges</p>
                      </div>
                      <div>
                        <p className="font-bold" style={{ color: p.accent }}>
                          {formatNgn(cash)}
                        </p>
                        <p style={{ color: p.muted }}>Cash</p>
                      </div>
                      <div>
                        <p className="font-bold">{outfitsSold}</p>
                        <p style={{ color: p.muted }}>Outfits</p>
                      </div>
                    </div>

                    <div className="mt-6 flex flex-wrap gap-3">
                      <Link
                        href={`/dashboard/${bundle.event.slug}`}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold transition hover:opacity-90"
                        style={{
                          backgroundColor: p.accent,
                          color: p.accentOnText,
                        }}
                      >
                        Manage Event
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                      <Link
                        href={`/e/${bundle.event.slug}`}
                        className="inline-flex items-center justify-center gap-1.5 rounded-full border px-4 py-2.5 text-xs font-bold transition hover:bg-black/5"
                        style={{ borderColor: p.border }}
                      >
                        Public Site
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
