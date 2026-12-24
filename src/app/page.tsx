import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck2,
  Check,
  Gift,
  HandHeart,
  MapPin,
  Palette,
  Shirt,
} from "lucide-react";
import { formatNgn, getPricingPlans } from "@/lib/types";
import { getPlatformSettings } from "@/lib/store";
import { Magnetic } from "@/components/motion/kit";
import { DuaSample, TemplateTheatre } from "@/components/landing/TemplateTheatre";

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
            <a href="#how-it-works" className="hover:text-[#22130C]">
              How It Works
            </a>
            <a href="#demos" className="hover:text-[#22130C]">
              Live Demos
            </a>
            <a href="#pricing" className="hover:text-[#22130C]">
              Pricing
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="mk-press whitespace-nowrap rounded-full px-3 py-2.5 text-[13px] font-semibold text-[#22130C] hover:bg-black/5 sm:px-4"
            >
              Sign in
            </Link>
            <Link
              href="/dashboard?setup=1&plan=royal"
              className="mk-press whitespace-nowrap rounded-full bg-[#AF390A] px-4 py-2.5 text-[13px] font-bold text-white hover:bg-[#7A2707] sm:px-5"
            >
              Create event
            </Link>
          </div>
        </div>
      </header>

      {/* Enticing Editorial Hero */}
      <section className="px-4 pb-20 pt-10 sm:pt-16">
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">

            <h1 className="mt-4 font-display text-4xl font-semibold leading-[1.06] tracking-tight sm:text-6xl">
              Stop chasing RSVPs, outfit payments, and gift calls in WhatsApp groups.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#5C3D2E] sm:text-lg">
              Give your guests one beautiful link in your own two colours. They book a seat, leave a
              dua, choose a gift from your list and order their aso-ebi. No app and no login.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Magnetic><Link
                href="/dashboard?setup=1&plan=royal"
                className="mk-press inline-flex items-center rounded-full bg-[#AF390A] px-7 py-4 text-base font-bold text-white hover:bg-[#7A2707]"
              >
                <span className="mag-label">Create your event from {formatNgn(plans[0].priceNgn)}</span>
              </Link></Magnetic>
              <a
                href="#demos"
                className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-white px-6 py-4 text-sm font-bold text-[#22130C] hover:border-[#AF390A] hover:text-[#AF390A]"
              >
                See how guests experience it
              </a>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-[#6B4A38]">
              <span>Event website software. One fee per event, no monthly charge.</span>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-5">
            <TemplateTheatre />
          </div>
        </div>
      </section>

      {/* Live Demo Trigger Strip (Demos are accessed ONLY via these buttons) */}
      <section id="demos" className="border-t border-black/10 bg-white px-4 py-16">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 rounded-[2rem] border border-black/10 bg-[#F6F1E7] p-7 sm:p-10 md:flex-row md:items-center">
          <div className="max-w-xl">
            <h2 className="mt-2 font-display text-2xl font-semibold sm:text-3xl">
              Try a live wedding or birthday page before you pay a kobo
            </h2>
            <p className="mt-2 text-sm text-[#5C3D2E]">
              Test booking a seat, pledging a gift, uploading a custom gift photo, and ordering
              matching outfits. Both demos return you right back here when you&apos;re done. You are seeing the Grand plan, with the
              floating icons and the cursor effect.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/e/amara-and-tunde-2026"
              className="inline-flex items-center gap-2 rounded-full bg-[#AF390A] px-6 py-3.5 text-sm font-bold text-white hover:bg-[#7A2707]"
            >
              View Demo Wedding
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/e/zainab-at-30"
              className="inline-flex items-center gap-2 rounded-full border border-[#22130C]/20 bg-white px-6 py-3.5 text-sm font-bold text-[#22130C] hover:border-[#8E2448] hover:text-[#8E2448]"
            >
              View Demo Birthday
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
        <div className="mx-auto mt-10 hidden max-w-6xl lg:block">
          <TemplateTheatre device="laptop" />
        </div>
      </section>

      {/* Duas */}
      <section className="bg-white px-4 pb-20 pt-4">
        <div className="mx-auto max-w-6xl">
          <h2 className="max-w-3xl font-display text-3xl font-semibold sm:text-5xl">
            A wall for every dua, prayer and blessing
          </h2>
          <p className="mb-8 mt-3 max-w-xl text-[#5C3D2E]">
            Open with your own, then let guests add theirs. Tap a heart to say Ameen.
          </p>
          <DuaSample />
        </div>
      </section>

      {/* How It Works & Features */}
      <section id="how-it-works" className="bg-white px-4 pb-20 pt-6">
        <div className="mx-auto max-w-6xl">
          <div className="max-w-2xl">
            <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">
              Every detail guests keep texting you about, answered in one place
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
                desc: "Upload your wishlist items with estimated prices. Guests pledge an item so nobody buys it twice, contribute towards it, or show you a surprise gift they are bringing.",
              },
              {
                icon: HandHeart,
                title: "A wall for duas and prayers",
                desc: "Guests leave a dua, a prayer or a blessing on your page, and everyone else can say Ameen. You choose the word, and you can hide any message.",
              },
              {
                icon: Shirt,
                title: "Matching Outfits Without the Spreadsheets",
                desc: "Display Bride's side lace, Groom's side fila caps, or squad Ankara with sizes, yards, stock limits, and deadlines. Orders and pickup notes stay organized automatically.",
              },
              {
                icon: MapPin,
                title: "Order of Events & Local Directions",
                desc: "Share your full programme, dress code swatches, Google Maps pin, landmark directions, and family WhatsApp contacts so nobody gets lost.",
              },
              {
                icon: Palette,
                title: "Five designs in your two colours",
                desc: "Velvet curtains, woven aso-oke, a framed portrait (or a carved mihrab for Muslim events), a moonlit garden or a full carnival. Your site and your dashboard both take on your colours.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="border-t-2 border-[#22130C] pt-5"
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
            Need help? {settings.supportEmail} or {settings.supportWhatsapp}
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
        <p className="mx-auto mt-6 max-w-6xl text-xs leading-relaxed text-[#6B4A38]">
          {settings.platformName} is event website software. It is not a bank, a wallet or a money transfer
          service. When a guest pays for an outfit or contributes to a gift, Paystack processes the payment and
          settles it to the host.
        </p>
      </footer>
    </div>
  );
}
