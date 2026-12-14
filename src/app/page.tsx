import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck2,
  Check,
  Gift,
  Landmark,
  MapPin,
  Palette,
  Shirt,
} from "lucide-react";
import { formatNgn, getPricingPlans } from "@/lib/types";
import { getPlatformSettings } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const settings = await getPlatformSettings();
  const plans = getPricingPlans(settings);

  return (
    <div className="min-h-screen bg-[#F6F1E7] text-[#22130C]">
      {/* Clean Public Navbar — No Host Dashboard or Admin links */}
      <header className="sticky top-0 z-40 px-4 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between rounded-full border border-black/10 bg-white/90 px-4 py-2.5 shadow-xs backdrop-blur-md sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#22130C] font-display text-sm font-bold text-white">
              {settings.platformName.slice(0, 1).toUpperCase()}
            </span>
            <span className="font-display text-lg font-bold tracking-tight">
              {settings.platformName}
            </span>
          </Link>

          <nav className="hidden items-center gap-8 text-sm font-medium text-[#6B4A38] md:flex">
            <a href="#how-it-works" className="transition hover:text-[#22130C]">
              How It Works
            </a>
            <a href="#demos" className="transition hover:text-[#22130C]">
              Live Demos
            </a>
            <a href="#pricing" className="transition hover:text-[#22130C]">
              Pricing
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-full border border-black/15 px-4 py-2 text-xs font-semibold text-[#22130C] transition hover:bg-black/5"
            >
              Sign In
            </Link>
            <Link
              href="/dashboard?setup=1&plan=royal"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#AF390A] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#7A2707] sm:px-5"
            >
              Create Your Event
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Enticing Editorial Hero */}
      <section className="px-4 pb-20 pt-10 sm:pt-16">
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#AF390A]">
              Weddings · Birthdays · Owambe · Milestones
            </p>

            <h1 className="mt-4 font-display text-4xl font-semibold leading-[1.06] tracking-tight sm:text-6xl">
              Stop chasing RSVPs, outfit payments, and gift calls in WhatsApp groups.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#5C3D2E] sm:text-lg">
              Give your guests one link that handles everything before the big day. They book
              their seat, pick a gift from your wishlist (or upload their own), send cash straight
              into your bank account, and order their matching outfits — no app download, no login needed.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/dashboard?setup=1&plan=royal"
                className="inline-flex items-center gap-2 rounded-full bg-[#AF390A] px-7 py-4 text-sm font-bold text-white shadow-lg shadow-[#AF390A]/20 transition hover:bg-[#7A2707]"
              >
                Launch Your Event Site — from {formatNgn(plans[0].priceNgn)}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#demos"
                className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-white px-6 py-4 text-sm font-bold text-[#22130C] transition hover:border-[#AF390A] hover:text-[#AF390A]"
              >
                See How Guests Experience It
              </a>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-[#6B4A38]">
              <span>One-time fee per event</span>
              <span>·</span>
              <span>Cash gifts &amp; outfit payments settle directly to your bank</span>
              <span>·</span>
              <span>Live in under 5 minutes</span>
            </div>
          </div>

          {/* Editorial Story Card */}
          <div className="lg:col-span-5">
            <div className="relative overflow-hidden rounded-[2.25rem] border border-black/10 bg-[#22130C] p-7 text-white shadow-2xl sm:p-9">
              <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#D4A84F]">
                What Your Guests See
              </p>
              <p className="mt-4 font-script text-5xl text-[#F0C87C]">
                Your Day, Your Colours
              </p>
              <p className="mt-3 text-sm leading-relaxed text-white/80">
                Pick the two colours of your celebration. Your guest site and your private host
                dashboard both dress themselves in balanced shades of those two colours — down to
                the cursor trail as guests scroll.
              </p>

              <div className="mt-7 space-y-3 border-t border-white/15 pt-6 text-xs">
                <div className="flex items-center justify-between rounded-2xl bg-white/10 px-4 py-3">
                  <span className="text-white/80">Seat Booking + Gate Code</span>
                  <span className="font-bold text-[#F0C87C]">Zero Login for Guests</span>
                </div>
                <div className="flex items-center justify-between rounded-2xl bg-white/10 px-4 py-3">
                  <span className="text-white/80">Wishlist + Off-List Photo Gifts</span>
                  <span className="font-bold text-emerald-300">No Duplicate Gifts</span>
                </div>
                <div className="flex items-center justify-between rounded-2xl bg-white/10 px-4 py-3">
                  <span className="text-white/80">Cash Gifts &amp; Outfit Orders</span>
                  <span className="font-bold text-white">Direct to Your Bank</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Demo Trigger Strip (Demos are accessed ONLY via these buttons) */}
      <section id="demos" className="border-t border-black/10 bg-white px-4 py-16">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 rounded-[2rem] border border-black/10 bg-[#F6F1E7] p-7 sm:p-10 md:flex-row md:items-center">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#AF390A]">
              Walk Through Like a Real Guest
            </p>
            <h2 className="mt-2 font-display text-2xl font-semibold sm:text-3xl">
              Try a live wedding or birthday page before you pay a kobo
            </h2>
            <p className="mt-2 text-sm text-[#5C3D2E]">
              Test booking a seat, pledging a gift, uploading a custom gift photo, and ordering
              matching outfits. Both demos return you right back here when you&apos;re done.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/e/amara-and-tunde-2026"
              className="inline-flex items-center gap-2 rounded-full bg-[#AF390A] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#7A2707]"
            >
              View Demo Wedding
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/e/zainab-at-30"
              className="inline-flex items-center gap-2 rounded-full border border-[#22130C]/20 bg-white px-6 py-3.5 text-sm font-bold text-[#22130C] transition hover:border-[#8E2448] hover:text-[#8E2448]"
            >
              View Demo Birthday
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* How It Works & Features */}
      <section id="how-it-works" className="bg-white px-4 pb-20 pt-6">
        <div className="mx-auto max-w-6xl">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#AF390A]">
              Built for Real Celebrations
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">
              Every detail guests keep texting you about — answered in one place
            </h2>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: CalendarCheck2,
                title: "Know Exactly Who Is Coming",
                desc: "Guests book their exact seats in 20 seconds and receive a check-in code plus a calendar reminder. No guesswork for your caterer or venue planner.",
              },
              {
                icon: Gift,
                title: "Get Gifts You Actually Need",
                desc: "Upload your wishlist items with estimated prices. Guests can pledge an item, pay its cash value, or upload a photo of a custom surprise gift they are bringing.",
              },
              {
                icon: Landmark,
                title: "Cash Gifts Straight to Your Bank",
                desc: "Connect your Nigerian bank account once in your dashboard. Guests pay instantly by card, bank transfer, or USSD — or pledge for a later date — and funds settle directly to you.",
              },
              {
                icon: Shirt,
                title: "Matching Outfits Without the Spreadsheets",
                desc: "Display Bride's side lace, Groom's side fila caps, or squad Ankara with sizes, yards, stock limits, and deadlines. Payments and pickup notes stay organized automatically.",
              },
              {
                icon: MapPin,
                title: "Order of Events & Local Directions",
                desc: "Share your full programme, dress code swatches, Google Maps pin, landmark directions, and family WhatsApp contacts so nobody gets lost.",
              },
              {
                icon: Palette,
                title: "Two Colours. Completely Yours.",
                desc: "Enter your event's two colours and we automatically build a balanced, legible palette across your public website and your host dashboard.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-3xl border border-black/10 bg-[#F6F1E7]/55 p-6"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#AF390A]/10 text-[#AF390A]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-xl font-semibold">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#5C3D2E]">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Pricing (20k / 30k / 50k) */}
      <section id="pricing" className="border-t border-black/10 bg-[#F6F1E7] px-4 py-20">
        <div className="mx-auto max-w-6xl">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#AF390A]">
              Simple Pricing
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">
              Pay once for your event. Keep your dashboard before and after.
            </h2>
            <p className="mt-2 text-sm text-[#5C3D2E]">
              Create your free host account with Google or email, pick your package, and launch
              your website in minutes.
            </p>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            {plans.map((plan) => {
              const featured = plan.id === "royal";
              return (
                <div
                  key={plan.id}
                  className={`flex flex-col justify-between rounded-[2rem] border p-8 ${
                    featured
                      ? "border-[#22130C] bg-[#22130C] text-white shadow-xl"
                      : "border-black/10 bg-white text-[#22130C]"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-2xl font-semibold">{plan.name}</h3>
                      {plan.badge && (
                        <span className="rounded-full bg-[#D4A84F] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#22130C]">
                          {plan.badge}
                        </span>
                      )}
                    </div>
                    <p
                      className={`mt-2 text-sm ${
                        featured ? "text-white/75" : "text-[#5C3D2E]"
                      }`}
                    >
                      {plan.summary}
                    </p>
                    <p className="mt-6 font-display text-4xl font-bold">
                      {formatNgn(plan.priceNgn)}
                      <span
                        className={`ml-1.5 font-sans text-xs font-medium ${
                          featured ? "text-white/60" : "text-[#6B4A38]"
                        }`}
                      >
                        / event
                      </span>
                    </p>

                    <ul className="mt-6 space-y-3 text-sm">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5">
                          <Check
                            className={`mt-0.5 h-4 w-4 shrink-0 ${
                              featured ? "text-[#D4A84F]" : "text-[#AF390A]"
                            }`}
                          />
                          <span className={featured ? "text-white/85" : "text-[#4A2E20]"}>
                            {feat}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    href={`/dashboard?setup=1&plan=${plan.id}`}
                    className={`mt-8 flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-bold transition ${
                      featured
                        ? "bg-[#AF390A] text-white hover:bg-[#C9491A]"
                        : "bg-[#22130C] text-white hover:bg-[#AF390A]"
                    }`}
                  >
                    Start with {plan.name}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer — Clean public links only */}
      <footer className="border-t border-black/10 bg-white px-4 py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 sm:flex-row">
          <p className="font-display text-base font-bold">{settings.platformName}</p>
          <p className="text-xs text-[#6B4A38]">
            Need help? {settings.supportEmail} · {settings.supportWhatsapp}
          </p>
          <div className="flex items-center gap-5 text-xs font-semibold text-[#6B4A38]">
            <Link href="/login" className="hover:text-[#22130C]">
              Host Sign In
            </Link>
            <Link href="/dashboard?setup=1&plan=royal" className="hover:text-[#22130C]">
              Create Event
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
