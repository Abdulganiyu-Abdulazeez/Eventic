"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Gift,
  Landmark,
  LayoutDashboard,
  Plus,
  Save,
  Settings,
  Shirt,
  Trash2,
  Upload,
  Users,
  Wallet,
} from "lucide-react";
import {
  formatNgn,
  type EventContact,
  type EventType,
  type FullEventBundle,
  type ScheduleItem,
} from "@/lib/types";
import {
  deriveEventPalette,
  getCursorEffectForEventType,
} from "@/lib/theme-engine";
import { TwoColorPicker } from "@/components/TwoColorPicker";

type TabId = "overview" | "details" | "guests" | "gifts" | "cash" | "outfits";

export function EventDashboardClient({
  initialBundle,
}: {
  initialBundle: FullEventBundle;
}) {
  const [bundle, setBundle] = useState<FullEventBundle>(initialBundle);
  const [tab, setTab] = useState<TabId>("overview");
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Editable event fields
  const [title, setTitle] = useState(bundle.event.title);
  const [subtitle, setSubtitle] = useState(bundle.event.subtitle);
  const [celebrantNames, setCelebrantNames] = useState(bundle.event.celebrantNames);
  const [eventType, setEventType] = useState<EventType>(bundle.event.eventType);
  const [hashtag, setHashtag] = useState(bundle.event.hashtag);
  const [venueName, setVenueName] = useState(bundle.event.venueName);
  const [venueAddress, setVenueAddress] = useState(bundle.event.venueAddress);
  const [city, setCity] = useState(bundle.event.city);
  const [mapUrl, setMapUrl] = useState(bundle.event.mapUrl || "");
  const [directions, setDirections] = useState(
    bundle.event.publicTransportDirections || ""
  );
  const [dressCodeNote, setDressCodeNote] = useState(bundle.event.dressCodeNote);
  const [primaryColor, setPrimaryColor] = useState(bundle.event.primaryColor);
  const [secondaryColor, setSecondaryColor] = useState(bundle.event.secondaryColor);
  const [bankName, setBankName] = useState(bundle.event.bankDetails?.bankName || "");
  const [bankCode, setBankCode] = useState(bundle.event.bankDetails?.bankCode || "058");
  const [accountName, setAccountName] = useState(
    bundle.event.bankDetails?.accountName || ""
  );
  const [accountNumber, setAccountNumber] = useState(
    bundle.event.bankDetails?.accountNumber || ""
  );
  const [subaccountCode, setSubaccountCode] = useState(
    bundle.event.bankDetails?.subaccountCode || ""
  );
  const [banks, setBanks] = useState<Array<{ name: string; code: string }>>([]);
  const [connectingBank, setConnectingBank] = useState(false);

  useEffect(() => {
    fetch("/api/paystack/banks")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.banks)) setBanks(d.banks);
      })
      .catch(() => {});
  }, []);

  async function handleConnectAutoPayout() {
    if (accountNumber.replace(/\D/g, "").length !== 10) {
      showToast("Enter a valid 10-digit Nigerian account number.");
      return;
    }
    setConnectingBank(true);
    try {
      const res = await fetch("/api/paystack/subaccount", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: bundle.event.slug,
          bankCode,
          accountNumber,
          accountName,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not connect bank.");
      if (data.bankDetails) {
        setBankName(data.bankDetails.bankName);
        setAccountName(data.bankDetails.accountName);
        setAccountNumber(data.bankDetails.accountNumber);
        setSubaccountCode(data.bankDetails.subaccountCode || "");
      }
      await refreshBundle();
      showToast("Automatic bank payouts connected!");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Bank connection failed.");
    } finally {
      setConnectingBank(false);
    }
  }
  const [enableCustomGifts, setEnableCustomGifts] = useState(
    bundle.event.enableCustomGifts
  );
  const [enableCashGifts, setEnableCashGifts] = useState(
    bundle.event.enableCashGifts
  );
  const [enableOutfitBooking, setEnableOutfitBooking] = useState(
    bundle.event.enableOutfitBooking
  );
  const [enableWelcomeCurtain, setEnableWelcomeCurtain] = useState(
    bundle.event.enableWelcomeCurtain
  );
  const [heroImageUrl, setHeroImageUrl] = useState(bundle.event.heroImageUrl || "");
  const [venueImageUrl, setVenueImageUrl] = useState(bundle.event.venueImageUrl || "");
  const [audioUrl, setAudioUrl] = useState(bundle.event.audioUrl || "");
  const [uploadingCover, setUploadingCover] = useState(false);
  const [quoteEyebrow, setQuoteEyebrow] = useState(
    bundle.event.prayerOrQuote?.eyebrow || "Welcome Note"
  );
  const [quoteText, setQuoteText] = useState(bundle.event.prayerOrQuote?.text || "");
  const [quoteSource, setQuoteSource] = useState(
    bundle.event.prayerOrQuote?.source || ""
  );
  const [contacts, setContacts] = useState<EventContact[]>(bundle.event.contacts);
  const [schedule, setSchedule] = useState<ScheduleItem[]>(bundle.schedule);

  // Live derived 2-colour palette applied to the entire Host Dashboard
  const palette = useMemo(
    () => deriveEventPalette(primaryColor, secondaryColor),
    [primaryColor, secondaryColor]
  );
  const cursorMeta = getCursorEffectForEventType(eventType);

  // Add wishlist gift form
  const [giftTitle, setGiftTitle] = useState("");
  const [giftCategory, setGiftCategory] = useState("Home");
  const [giftPrice, setGiftPrice] = useState("");
  const [giftDesc, setGiftDesc] = useState("");
  const [giftImage, setGiftImage] = useState("");
  const [giftStoreUrl, setGiftStoreUrl] = useState("");
  const [uploadingGiftImg, setUploadingGiftImg] = useState(false);

  // Add outfit form
  const [outfitName, setOutfitName] = useState("");
  const [outfitAudience, setOutfitAudience] = useState("Bride's Side");
  const [outfitPrice, setOutfitPrice] = useState("");
  const [outfitSizes, setOutfitSizes] = useState("5 Yards + Gele, 5 Yards Only");
  const [outfitDeadline, setOutfitDeadline] = useState("");
  const [outfitDesc, setOutfitDesc] = useState("");
  const [outfitImage, setOutfitImage] = useState("");
  const [uploadingOutfitImg, setUploadingOutfitImg] = useState(false);

  const [guestSearch, setGuestSearch] = useState("");

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  }

  async function refreshBundle() {
    const res = await fetch(`/api/events/${bundle.event.slug}`);
    if (res.ok) {
      const data = await res.json();
      setBundle(data.bundle);
    }
  }

  async function handleCopyLink() {
    const url = `${window.location.origin}/e/${bundle.event.slug}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleTogglePublish() {
    setSaving(true);
    try {
      const res = await fetch(`/api/events/${bundle.event.slug}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: !bundle.event.isPublished }),
      });
      if (res.ok) {
        const data = await res.json();
        setBundle(data.bundle);
        showToast(
          data.bundle.event.isPublished ? "Event site published." : "Event site paused."
        );
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveDetails(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/events/${bundle.event.slug}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          subtitle,
          celebrantNames,
          eventType,
          hashtag,
          venueName,
          venueAddress,
          city,
          mapUrl,
          publicTransportDirections: directions,
          dressCodeNote,
          primaryColor,
          secondaryColor,
          enableCustomGifts,
          enableCashGifts,
          enableOutfitBooking,
          enableWelcomeCurtain,
          heroImageUrl: heroImageUrl || undefined,
          venueImageUrl: venueImageUrl || undefined,
          audioUrl: audioUrl || undefined,
          prayerOrQuote: quoteText.trim()
            ? {
                eyebrow: quoteEyebrow.trim() || "Note",
                text: quoteText.trim(),
                source: quoteSource.trim() || undefined,
              }
            : undefined,
          contacts: contacts.filter((c) => c.name.trim() && c.phone.trim()),
          bankDetails: {
            bankName,
            bankCode,
            accountName,
            accountNumber,
            subaccountCode: subaccountCode || undefined,
            autoPayoutEnabled: Boolean(subaccountCode),
          },
          schedule,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setBundle(data.bundle);
        setSchedule(data.bundle.schedule);
        showToast("Event settings and colours updated.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleImageUpload(
    file: File,
    onDone: (url: string) => void,
    setBusy: (b: boolean) => void
  ) {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/uploads", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      onDone(data.url);
      showToast("Photo uploaded.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleAddGift(e: React.FormEvent) {
    e.preventDefault();
    if (!giftTitle.trim()) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/events/${bundle.event.slug}/gifts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: giftTitle,
          category: giftCategory,
          estimatedPriceNgn: Number(giftPrice) || 0,
          description: giftDesc,
          imageUrl: giftImage,
          storeUrl: giftStoreUrl,
        }),
      });
      if (res.ok) {
        setGiftTitle("");
        setGiftPrice("");
        setGiftDesc("");
        setGiftImage("");
        setGiftStoreUrl("");
        await refreshBundle();
        showToast("Wishlist item added.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteGift(giftId: string) {
    const res = await fetch(
      `/api/events/${bundle.event.slug}/gifts?giftId=${encodeURIComponent(giftId)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      await refreshBundle();
      showToast("Item removed.");
    }
  }

  async function handleAddOutfit(e: React.FormEvent) {
    e.preventDefault();
    if (!outfitName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/events/${bundle.event.slug}/outfits`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: outfitName,
          audienceTag: outfitAudience,
          priceNgn: Number(outfitPrice) || 0,
          availableSizes: outfitSizes,
          orderDeadline: outfitDeadline || undefined,
          description: outfitDesc,
          imageUrl: outfitImage,
        }),
      });
      if (res.ok) {
        setOutfitName("");
        setOutfitPrice("");
        setOutfitDesc("");
        setOutfitImage("");
        await refreshBundle();
        showToast("Outfit package added.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteOutfit(outfitId: string) {
    const res = await fetch(
      `/api/events/${bundle.event.slug}/outfits?outfitId=${encodeURIComponent(
        outfitId
      )}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      await refreshBundle();
      showToast("Outfit removed.");
    }
  }

  async function handleToggleCheckIn(rsvpId: string) {
    const res = await fetch(`/api/events/${bundle.event.slug}/rsvps`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rsvpId }),
    });
    if (res.ok) {
      await refreshBundle();
    }
  }

  function handleExportCsv() {
    const headers = [
      "Name",
      "Phone",
      "Email",
      "Slots",
      "Group",
      "Access Code",
      "Checked In",
      "Note",
    ];
    const rows = bundle.rsvps.map((r) => [
      r.guestName,
      r.guestPhone,
      r.guestEmail || "",
      String(r.guestsCount),
      r.partySide,
      r.accessCode,
      r.checkedIn ? "Yes" : "No",
      (r.dietaryOrNote || "").replace(/,/g, ";"),
    ]);
    const csv = [headers, ...rows].map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${bundle.event.slug}-guests.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const totalSeats = bundle.rsvps.reduce((s, r) => s + r.guestsCount, 0);
  const checkedInCount = bundle.rsvps
    .filter((r) => r.checkedIn)
    .reduce((s, r) => s + r.guestsCount, 0);
  const paidCash = bundle.cashGifts
    .filter((c) => c.paymentStatus === "paid")
    .reduce((s, c) => s + c.amountNgn, 0);
  const pledgedCash = bundle.cashGifts
    .filter((c) => c.paymentStatus !== "paid")
    .reduce((s, c) => s + c.amountNgn, 0);
  const outfitRevenue = bundle.outfitOrders.reduce(
    (s, o) => s + o.totalAmountNgn,
    0
  );
  const customGuestGifts = bundle.gifts.filter((g) => g.isCustomGuestGift);
  const wishlistGifts = bundle.gifts.filter((g) => !g.isCustomGuestGift);

  const filteredRsvps = bundle.rsvps.filter((r) => {
    const q = guestSearch.toLowerCase();
    return (
      r.guestName.toLowerCase().includes(q) ||
      r.accessCode.toLowerCase().includes(q) ||
      r.partySide.toLowerCase().includes(q) ||
      r.guestPhone.toLowerCase().includes(q)
    );
  });

  const navItems: {
    id: TabId;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "details", label: "Event, Colours & Schedule", icon: Settings },
    { id: "guests", label: "RSVPs & Slots", icon: Users, badge: bundle.rsvps.length },
    { id: "gifts", label: "Wishlist & Gifts", icon: Gift, badge: bundle.pledges.length },
    { id: "cash", label: "Cash Gifts", icon: Wallet, badge: bundle.cashGifts.length },
    { id: "outfits", label: "Aso Ebi & Outfits", icon: Shirt, badge: bundle.outfitOrders.length },
  ];

  return (
    <div
      className="min-h-screen transition-colors"
      style={{ backgroundColor: palette.bg, color: palette.ink }}
    >
      {toast && (
        <div
          className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-full px-5 py-3 text-xs font-bold text-white shadow-xl"
          style={{ backgroundColor: palette.curtainBg }}
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          {toast}
        </div>
      )}

      {/* Top Bar styled in the event's 2-colour theme */}
      <header
        className="sticky top-0 z-30 border-b bg-white/92 backdrop-blur-md"
        style={{ borderColor: palette.border }}
      >
        <div
          className="h-1 w-full"
          style={{
            background: `linear-gradient(90deg, ${palette.accent}, ${palette.secondary})`,
          }}
        />
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="rounded-full border p-2 transition hover:bg-black/5"
              style={{ borderColor: palette.border, color: palette.muted }}
              aria-label="Back to all events"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-lg font-bold sm:text-xl">
                  {bundle.event.title}
                </h1>
                <span
                  className="rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                  style={{
                    backgroundColor: palette.accentSoft,
                    color: palette.accent,
                  }}
                >
                  {bundle.event.planTier}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-black/10 bg-white px-2 py-0.5 text-[10px] font-semibold">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: primaryColor }}
                  />
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: secondaryColor }}
                  />
                  {cursorMeta.label}
                </span>
              </div>
              <p className="text-xs" style={{ color: palette.muted }}>
                {bundle.event.hashtag} · {bundle.event.venueName}, {bundle.event.city}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 rounded-full border bg-white px-3.5 py-2 text-xs font-bold transition hover:bg-black/5"
              style={{ borderColor: palette.border, color: palette.ink }}
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? "Copied" : "Copy Link"}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleTogglePublish}
              className={`rounded-full px-3.5 py-2 text-xs font-bold transition ${
                bundle.event.isPublished
                  ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                  : "bg-amber-100 text-amber-800 hover:bg-amber-200"
              }`}
            >
              {bundle.event.isPublished ? "Live" : "Draft"}
            </button>
            <Link
              href={`/e/${bundle.event.slug}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition hover:opacity-90"
              style={{
                backgroundColor: palette.accent,
                color: palette.accentOnText,
              }}
            >
              Open Event Site
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto flex max-w-7xl flex-wrap gap-1 px-4 pb-2.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className="inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition"
                style={
                  active
                    ? {
                        backgroundColor: palette.accent,
                        color: palette.accentOnText,
                      }
                    : { color: palette.muted }
                }
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
                {typeof item.badge === "number" && (
                  <span
                    className="rounded-full px-1.5 py-0.5 text-[10px]"
                    style={
                      active
                        ? { backgroundColor: "rgba(255,255,255,0.22)", color: "#fff" }
                        : { backgroundColor: palette.accentSoft, color: palette.accent }
                    }
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8">
        {/* ================= OVERVIEW ================= */}
        {tab === "overview" && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div
                className="rounded-3xl border bg-white p-5"
                style={{ borderColor: palette.border }}
              >
                <p className="text-xs font-semibold" style={{ color: palette.muted }}>
                  Slots Booked
                </p>
                <p className="mt-2 font-display text-3xl font-bold">
                  {totalSeats}{" "}
                  <span className="font-sans text-xs font-medium" style={{ color: palette.muted }}>
                    / {bundle.event.guestCapacity}
                  </span>
                </p>
                <p className="mt-1 text-xs text-emerald-700">
                  {checkedInCount} checked in
                </p>
              </div>

              <div
                className="rounded-3xl border bg-white p-5"
                style={{ borderColor: palette.border }}
              >
                <p className="text-xs font-semibold" style={{ color: palette.muted }}>
                  Cash Received
                </p>
                <p
                  className="mt-2 font-display text-3xl font-bold"
                  style={{ color: palette.accent }}
                >
                  {formatNgn(paidCash)}
                </p>
                <p className="mt-1 text-xs" style={{ color: palette.muted }}>
                  + {formatNgn(pledgedCash)} pledged
                </p>
              </div>

              <div
                className="rounded-3xl border bg-white p-5"
                style={{ borderColor: palette.border }}
              >
                <p className="text-xs font-semibold" style={{ color: palette.muted }}>
                  Gift Pledges
                </p>
                <p className="mt-2 font-display text-3xl font-bold">
                  {bundle.pledges.length}
                </p>
                <p className="mt-1 text-xs" style={{ color: palette.muted }}>
                  {customGuestGifts.length} off-list guest gift(s)
                </p>
              </div>

              <div
                className="rounded-3xl border bg-white p-5"
                style={{ borderColor: palette.border }}
              >
                <p className="text-xs font-semibold" style={{ color: palette.muted }}>
                  Outfit Orders
                </p>
                <p className="mt-2 font-display text-3xl font-bold">
                  {formatNgn(outfitRevenue)}
                </p>
                <p className="mt-1 text-xs" style={{ color: palette.muted }}>
                  {bundle.outfitOrders.length} orders
                </p>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div
                className="rounded-3xl border bg-white p-6"
                style={{ borderColor: palette.border }}
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-semibold">Recent RSVPs</h2>
                  <button
                    type="button"
                    onClick={() => setTab("guests")}
                    className="text-xs font-bold hover:underline"
                    style={{ color: palette.accent }}
                  >
                    View All
                  </button>
                </div>
                <div className="mt-4 space-y-3">
                  {bundle.rsvps.slice(0, 5).map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between rounded-2xl px-4 py-3 text-sm"
                      style={{ backgroundColor: palette.bg }}
                    >
                      <div>
                        <p className="font-bold">{r.guestName}</p>
                        <p className="text-xs" style={{ color: palette.muted }}>
                          {r.guestsCount} seat(s) · {r.partySide}
                        </p>
                      </div>
                      <span
                        className="rounded-full bg-white px-3 py-1 font-mono text-xs font-bold"
                        style={{ color: palette.accent }}
                      >
                        {r.accessCode}
                      </span>
                    </div>
                  ))}
                  {bundle.rsvps.length === 0 && (
                    <p className="text-sm" style={{ color: palette.muted }}>
                      No RSVPs yet. Share your link to start taking slots.
                    </p>
                  )}
                </div>
              </div>

              <div
                className="rounded-3xl border bg-white p-6"
                style={{ borderColor: palette.border }}
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-semibold">
                    Recent Gifts &amp; Cash
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab("gifts")}
                    className="text-xs font-bold hover:underline"
                    style={{ color: palette.accent }}
                  >
                    Open Registry
                  </button>
                </div>
                <div className="mt-4 space-y-3">
                  {bundle.pledges.slice(0, 3).map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-2xl px-4 py-3 text-sm"
                      style={{ backgroundColor: palette.bg }}
                    >
                      <div>
                        <p className="font-bold">
                          {p.giftTitle}
                          {p.pledgeType === "custom_item" && (
                            <span
                              className="ml-2 rounded-full px-2 py-0.5 text-[10px]"
                              style={{
                                backgroundColor: palette.accent,
                                color: palette.accentOnText,
                              }}
                            >
                              Off-List
                            </span>
                          )}
                        </p>
                        <p className="text-xs" style={{ color: palette.muted }}>
                          {p.guestName} · {p.pledgeType.replace("_", " ")}
                        </p>
                      </div>
                      <span className="text-xs font-bold" style={{ color: palette.accent }}>
                        {p.amountNgn > 0 ? formatNgn(p.amountNgn) : "Item"}
                      </span>
                    </div>
                  ))}
                  {bundle.cashGifts.slice(0, 2).map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between rounded-2xl bg-emerald-50/75 px-4 py-3 text-sm"
                    >
                      <div>
                        <p className="font-bold">Cash · {c.guestName}</p>
                        <p className="text-xs text-neutral-600">
                          {c.paymentStatus === "paid" ? "Paid Online" : "Pledged"}
                        </p>
                      </div>
                      <span className="font-bold text-emerald-700">
                        {formatNgn(c.amountNgn)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= DETAILS, 2-COLOUR THEME & SCHEDULE ================= */}
        {tab === "details" && (
          <form onSubmit={handleSaveDetails} className="space-y-6">
            {/* 2-Colour Theme & Event Type */}
            <div
              className="rounded-3xl border bg-white p-6"
              style={{ borderColor: palette.border }}
            >
              <h2 className="font-display text-2xl font-semibold">
                Event Colours &amp; Type
              </h2>
              <p className="mt-1 text-xs" style={{ color: palette.muted }}>
                Choose your event type and two colours. Both your guest site and this dashboard
                adapt automatically, and your cursor trail matches the event type.
              </p>

              <div className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-6">
                {(
                  [
                    ["wedding", "Wedding"],
                    ["birthday", "Birthday"],
                    ["graduation", "Graduation"],
                    ["anniversary", "Anniversary"],
                    ["naming", "Naming"],
                    ["other", "Other"],
                  ] as [EventType, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setEventType(key)}
                    className="rounded-xl border px-3 py-2 text-xs font-bold transition"
                    style={
                      eventType === key
                        ? {
                            backgroundColor: palette.accent,
                            borderColor: palette.accent,
                            color: palette.accentOnText,
                          }
                        : { borderColor: palette.border }
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="mt-5">
                <TwoColorPicker
                  primaryColor={primaryColor}
                  secondaryColor={secondaryColor}
                  eventType={eventType}
                  onChange={(p, s) => {
                    setPrimaryColor(p);
                    setSecondaryColor(s);
                  }}
                />
              </div>
            </div>

            {/* Event Details */}
            <div
              className="rounded-3xl border bg-white p-6"
              style={{ borderColor: palette.border }}
            >
              <h2 className="font-display text-2xl font-semibold">
                Event Information
              </h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-bold" style={{ color: palette.muted }}>
                    Event Title
                  </label>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm"
                    style={{ borderColor: palette.border }}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold" style={{ color: palette.muted }}>
                    Subtitle
                  </label>
                  <input
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    className="mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm"
                    style={{ borderColor: palette.border }}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold" style={{ color: palette.muted }}>
                    Celebrant Name(s)
                  </label>
                  <input
                    value={celebrantNames}
                    onChange={(e) => setCelebrantNames(e.target.value)}
                    className="mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm"
                    style={{ borderColor: palette.border }}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold" style={{ color: palette.muted }}>
                    Hashtag
                  </label>
                  <input
                    value={hashtag}
                    onChange={(e) => setHashtag(e.target.value)}
                    className="mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm"
                    style={{ borderColor: palette.border }}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold" style={{ color: palette.muted }}>
                    Venue Name
                  </label>
                  <input
                    value={venueName}
                    onChange={(e) => setVenueName(e.target.value)}
                    className="mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm"
                    style={{ borderColor: palette.border }}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold" style={{ color: palette.muted }}>
                    City
                  </label>
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm"
                    style={{ borderColor: palette.border }}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-bold" style={{ color: palette.muted }}>
                    Street Address
                  </label>
                  <input
                    value={venueAddress}
                    onChange={(e) => setVenueAddress(e.target.value)}
                    className="mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm"
                    style={{ borderColor: palette.border }}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-bold" style={{ color: palette.muted }}>
                    Google Maps URL
                  </label>
                  <input
                    value={mapUrl}
                    onChange={(e) => setMapUrl(e.target.value)}
                    className="mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm"
                    style={{ borderColor: palette.border }}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-bold" style={{ color: palette.muted }}>
                    Directions &amp; Landmarks
                  </label>
                  <textarea
                    rows={3}
                    value={directions}
                    onChange={(e) => setDirections(e.target.value)}
                    className="mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm"
                    style={{ borderColor: palette.border }}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-bold" style={{ color: palette.muted }}>
                    Dress Code Note
                  </label>
                  <textarea
                    rows={2}
                    value={dressCodeNote}
                    onChange={(e) => setDressCodeNote(e.target.value)}
                    className="mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm"
                    style={{ borderColor: palette.border }}
                  />
                </div>
              </div>

              {/* Bank details & toggles */}
              <div className="mt-6 grid gap-6 border-t pt-5 sm:grid-cols-2" style={{ borderColor: palette.border }}>
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: palette.muted }}>
                    <Landmark className="h-3.5 w-3.5" style={{ color: palette.accent }} />
                    Automatic Bank Payouts
                  </p>
                  <p className="mt-1 text-[11px]" style={{ color: palette.muted }}>
                    Connect your bank once — cash gifts and Aso Ebi payments settle automatically
                    into your account.
                  </p>
                  {subaccountCode && (
                    <div className="mt-2 rounded-xl bg-emerald-50 px-3 py-2 text-[11px] font-semibold text-emerald-800">
                      Automatic Payouts Active · {bankName || "Connected Bank"} (****
                      {accountNumber.slice(-4)})
                    </div>
                  )}
                  <div className="mt-2 space-y-2">
                    <select
                      value={bankCode}
                      onChange={(e) => {
                        const code = e.target.value;
                        setBankCode(code);
                        const found = banks.find((b) => b.code === code);
                        if (found) setBankName(found.name);
                      }}
                      className="w-full rounded-xl border bg-white px-3 py-2 text-xs font-medium"
                      style={{ borderColor: palette.border }}
                    >
                      {banks.length === 0 ? (
                        <option value="058">Guaranty Trust Bank (GTBank)</option>
                      ) : (
                        banks.map((b) => (
                          <option key={b.code} value={b.code}>
                            {b.name}
                          </option>
                        ))
                      )}
                    </select>
                    <input
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value)}
                      placeholder="10-digit NUBAN Account Number"
                      maxLength={10}
                      className="w-full rounded-xl border px-3 py-2 text-xs font-mono"
                      style={{ borderColor: palette.border }}
                    />
                    <input
                      value={accountName}
                      onChange={(e) => setAccountName(e.target.value)}
                      placeholder="Account Holder Name"
                      className="w-full rounded-xl border px-3 py-2 text-xs"
                      style={{ borderColor: palette.border }}
                    />
                    <button
                      type="button"
                      disabled={connectingBank}
                      onClick={handleConnectAutoPayout}
                      className="w-full rounded-full px-4 py-2 text-xs font-bold transition hover:opacity-90 disabled:opacity-50"
                      style={{
                        backgroundColor: palette.accent,
                        color: palette.accentOnText,
                      }}
                    >
                      {connectingBank
                        ? "Verifying & Connecting Bank..."
                        : subaccountCode
                        ? "Update Payout Bank Account"
                        : "Connect Bank for Automatic Payouts"}
                    </button>
                  </div>
                </div>

                <div className="space-y-3 text-xs font-semibold">
                  <p className="text-xs font-bold uppercase tracking-wider" style={{ color: palette.muted }}>
                    Active Guest Sections
                  </p>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={enableCustomGifts}
                      onChange={(e) => setEnableCustomGifts(e.target.checked)}
                      style={{ accentColor: palette.accent }}
                    />
                    Allow guests to upload off-list gifts
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={enableCashGifts}
                      onChange={(e) => setEnableCashGifts(e.target.checked)}
                      style={{ accentColor: palette.accent }}
                    />
                    Enable cash gifts &amp; instant online checkout
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={enableOutfitBooking}
                      onChange={(e) => setEnableOutfitBooking(e.target.checked)}
                      style={{ accentColor: palette.accent }}
                    />
                    Enable Aso Ebi / outfit booking
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={enableWelcomeCurtain}
                      onChange={(e) => setEnableWelcomeCurtain(e.target.checked)}
                      style={{ accentColor: palette.accent }}
                    />
                    Show entry welcome curtain
                  </label>
                </div>
              </div>

              {/* Cover Photos, Audio & Note */}
              <div
                className="mt-6 grid gap-4 border-t pt-5 sm:grid-cols-2"
                style={{ borderColor: palette.border }}
              >
                <div>
                  <label className="text-xs font-bold" style={{ color: palette.muted }}>
                    Venue Backdrop Photo
                  </label>
                  <div className="mt-1.5 flex items-center gap-2">
                    <input
                      value={venueImageUrl}
                      onChange={(e) => setVenueImageUrl(e.target.value)}
                      placeholder="Photo URL or upload"
                      className="flex-1 rounded-xl border px-3 py-2 text-xs"
                      style={{ borderColor: palette.border }}
                    />
                    <label
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold"
                      style={{
                        backgroundColor: palette.accentSoft,
                        color: palette.accent,
                      }}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingCover ? "..." : "Upload"}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleImageUpload(f, setVenueImageUrl, setUploadingCover);
                        }}
                      />
                    </label>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold" style={{ color: palette.muted }}>
                    Hero Cover Photo (Card Preview)
                  </label>
                  <div className="mt-1.5 flex items-center gap-2">
                    <input
                      value={heroImageUrl}
                      onChange={(e) => setHeroImageUrl(e.target.value)}
                      placeholder="Photo URL or upload"
                      className="flex-1 rounded-xl border px-3 py-2 text-xs"
                      style={{ borderColor: palette.border }}
                    />
                    <label
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold"
                      style={{
                        backgroundColor: palette.accentSoft,
                        color: palette.accent,
                      }}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingCover ? "..." : "Upload"}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleImageUpload(f, setHeroImageUrl, setUploadingCover);
                        }}
                      />
                    </label>
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="text-xs font-bold" style={{ color: palette.muted }}>
                    Optional Background Music URL (.mp3)
                  </label>
                  <input
                    value={audioUrl}
                    onChange={(e) => setAudioUrl(e.target.value)}
                    placeholder="https://example.com/song.mp3 (shows a floating play/mute pill when set)"
                    className="mt-1 w-full rounded-xl border px-3.5 py-2 text-xs"
                    style={{ borderColor: palette.border }}
                  />
                </div>

                <div>
                  <label className="text-xs font-bold" style={{ color: palette.muted }}>
                    Welcome / Blessing Heading
                  </label>
                  <input
                    value={quoteEyebrow}
                    onChange={(e) => setQuoteEyebrow(e.target.value)}
                    placeholder="From Both Families"
                    className="mt-1 w-full rounded-xl border px-3.5 py-2 text-xs"
                    style={{ borderColor: palette.border }}
                  />
                </div>

                <div>
                  <label className="text-xs font-bold" style={{ color: palette.muted }}>
                    Attribution
                  </label>
                  <input
                    value={quoteSource}
                    onChange={(e) => setQuoteSource(e.target.value)}
                    placeholder="Okafor & Adeyemi Families"
                    className="mt-1 w-full rounded-xl border px-3.5 py-2 text-xs"
                    style={{ borderColor: palette.border }}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="text-xs font-bold" style={{ color: palette.muted }}>
                    Welcome Note / Prayer Text
                  </label>
                  <textarea
                    rows={2}
                    value={quoteText}
                    onChange={(e) => setQuoteText(e.target.value)}
                    className="mt-1 w-full rounded-xl border px-3.5 py-2 text-xs"
                    style={{ borderColor: palette.border }}
                  />
                </div>
              </div>
            </div>

            {/* Family / Coordinator WhatsApp Contacts */}
            <div
              className="rounded-3xl border bg-white p-6"
              style={{ borderColor: palette.border }}
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-semibold">
                  Enquiry &amp; Family WhatsApp Contacts
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    setContacts([
                      ...contacts,
                      { side: "Enquiries", name: "", phone: "", role: "" },
                    ])
                  }
                  className="inline-flex items-center gap-1 rounded-full px-3.5 py-2 text-xs font-bold transition"
                  style={{
                    backgroundColor: palette.accentSoft,
                    color: palette.accent,
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Contact
                </button>
              </div>

              <div className="mt-4 space-y-3">
                {contacts.map((contact, idx) => (
                  <div
                    key={idx}
                    className="grid gap-3 rounded-2xl border p-4 sm:grid-cols-12"
                    style={{
                      backgroundColor: palette.bg,
                      borderColor: palette.border,
                    }}
                  >
                    <input
                      value={contact.side}
                      onChange={(e) => {
                        const next = [...contacts];
                        next[idx] = { ...contact, side: e.target.value };
                        setContacts(next);
                      }}
                      placeholder="Group (Bride's Side)"
                      className="rounded-xl border bg-white px-3 py-2 text-xs font-semibold sm:col-span-3"
                      style={{ borderColor: palette.border }}
                    />
                    <input
                      value={contact.name}
                      onChange={(e) => {
                        const next = [...contacts];
                        next[idx] = { ...contact, name: e.target.value };
                        setContacts(next);
                      }}
                      placeholder="Full Name"
                      className="rounded-xl border bg-white px-3 py-2 text-xs sm:col-span-3"
                      style={{ borderColor: palette.border }}
                    />
                    <input
                      value={contact.phone}
                      onChange={(e) => {
                        const next = [...contacts];
                        next[idx] = { ...contact, phone: e.target.value };
                        setContacts(next);
                      }}
                      placeholder="+234 803 000 0000"
                      className="rounded-xl border bg-white px-3 py-2 text-xs sm:col-span-3"
                      style={{ borderColor: palette.border }}
                    />
                    <input
                      value={contact.role || ""}
                      onChange={(e) => {
                        const next = [...contacts];
                        next[idx] = { ...contact, role: e.target.value };
                        setContacts(next);
                      }}
                      placeholder="Role (Aso Ebi, Venue)"
                      className="rounded-xl border bg-white px-3 py-2 text-xs sm:col-span-2"
                      style={{ borderColor: palette.border }}
                    />
                    <button
                      type="button"
                      onClick={() => setContacts(contacts.filter((_, i) => i !== idx))}
                      className="flex items-center justify-center rounded-xl text-red-600 hover:bg-red-50 sm:col-span-1"
                      aria-label="Remove contact"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Order of Events */}
            <div
              className="rounded-3xl border bg-white p-6"
              style={{ borderColor: palette.border }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CalendarClock className="h-5 w-5" style={{ color: palette.accent }} />
                  <h2 className="font-display text-2xl font-semibold">Order of Events</h2>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setSchedule([
                      ...schedule,
                      {
                        id: `new-${Date.now()}`,
                        eventId: bundle.event.id,
                        timeLabel: "4:00 PM",
                        title: "",
                        description: "",
                        sortOrder: schedule.length + 1,
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 rounded-full px-3.5 py-2 text-xs font-bold transition"
                  style={{
                    backgroundColor: palette.accentSoft,
                    color: palette.accent,
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Slot
                </button>
              </div>

              <div className="mt-4 space-y-3">
                {schedule.map((item, idx) => (
                  <div
                    key={item.id}
                    className="grid gap-3 rounded-2xl border p-4 sm:grid-cols-12"
                    style={{
                      backgroundColor: palette.bg,
                      borderColor: palette.border,
                    }}
                  >
                    <input
                      value={item.timeLabel}
                      onChange={(e) => {
                        const next = [...schedule];
                        next[idx] = { ...item, timeLabel: e.target.value };
                        setSchedule(next);
                      }}
                      placeholder="11:00 AM"
                      className="rounded-xl border bg-white px-3 py-2 text-xs font-bold sm:col-span-2"
                      style={{ borderColor: palette.border }}
                    />
                    <input
                      value={item.title}
                      onChange={(e) => {
                        const next = [...schedule];
                        next[idx] = { ...item, title: e.target.value };
                        setSchedule(next);
                      }}
                      placeholder="Programme item"
                      className="rounded-xl border bg-white px-3 py-2 text-xs font-semibold sm:col-span-4"
                      style={{ borderColor: palette.border }}
                    />
                    <input
                      value={item.description}
                      onChange={(e) => {
                        const next = [...schedule];
                        next[idx] = { ...item, description: e.target.value };
                        setSchedule(next);
                      }}
                      placeholder="Short details"
                      className="rounded-xl border bg-white px-3 py-2 text-xs sm:col-span-5"
                      style={{ borderColor: palette.border }}
                    />
                    <button
                      type="button"
                      onClick={() => setSchedule(schedule.filter((_, i) => i !== idx))}
                      className="flex items-center justify-center rounded-xl text-red-600 hover:bg-red-50 sm:col-span-1"
                      aria-label="Remove schedule item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-bold shadow-md transition hover:opacity-90 disabled:opacity-60"
              style={{
                backgroundColor: palette.accent,
                color: palette.accentOnText,
              }}
            >
              <Save className="h-4 w-4" />
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </form>
        )}

        {/* ================= GUESTS & RSVPS ================= */}
        {tab === "guests" && (
          <div
            className="rounded-3xl border bg-white p-6"
            style={{ borderColor: palette.border }}
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-semibold">
                  Booked Slots &amp; Check-In
                </h2>
                <p className="text-xs" style={{ color: palette.muted }}>
                  {totalSeats} seats booked across {bundle.rsvps.length} RSVPs · {checkedInCount}{" "}
                  checked in
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={guestSearch}
                  onChange={(e) => setGuestSearch(e.target.value)}
                  placeholder="Search name, code, phone..."
                  className="rounded-full border px-4 py-2 text-xs outline-none"
                  style={{ borderColor: palette.border }}
                />
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold hover:bg-black/5"
                  style={{ borderColor: palette.border }}
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </button>
              </div>
            </div>

            <div className="mt-6 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead
                  className="border-b text-xs uppercase"
                  style={{ borderColor: palette.border, color: palette.muted }}
                >
                  <tr>
                    <th className="pb-3 pr-4">Guest</th>
                    <th className="pb-3 pr-4">Seats</th>
                    <th className="pb-3 pr-4">Group</th>
                    <th className="pb-3 pr-4">Access Code</th>
                    <th className="pb-3 pr-4">Note</th>
                    <th className="pb-3 text-right">Check-In</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: palette.border }}>
                  {filteredRsvps.map((r) => (
                    <tr key={r.id}>
                      <td className="py-3.5 pr-4">
                        <p className="font-bold">{r.guestName}</p>
                        <p className="text-xs" style={{ color: palette.muted }}>
                          {r.guestPhone} {r.guestEmail ? `· ${r.guestEmail}` : ""}
                        </p>
                      </td>
                      <td className="py-3.5 pr-4 font-bold">{r.guestsCount}</td>
                      <td className="py-3.5 pr-4 text-xs">{r.partySide}</td>
                      <td className="py-3.5 pr-4">
                        <span
                          className="rounded-full px-3 py-1 font-mono text-xs font-bold"
                          style={{
                            backgroundColor: palette.accentSoft,
                            color: palette.accent,
                          }}
                        >
                          {r.accessCode}
                        </span>
                      </td>
                      <td className="py-3.5 pr-4 text-xs" style={{ color: palette.muted }}>
                        {r.dietaryOrNote || "—"}
                      </td>
                      <td className="py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleToggleCheckIn(r.id)}
                          className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                            r.checkedIn
                              ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                              : "border hover:bg-black/5"
                          }`}
                          style={!r.checkedIn ? { borderColor: palette.border } : undefined}
                        >
                          {r.checkedIn ? "Checked In" : "Mark Arrived"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filteredRsvps.length === 0 && (
                <p className="py-8 text-center text-sm" style={{ color: palette.muted }}>
                  No matching guest slots found.
                </p>
              )}
            </div>
          </div>
        )}

        {/* ================= GIFTS ================= */}
        {tab === "gifts" && (
          <div className="space-y-8">
            <form
              onSubmit={handleAddGift}
              className="rounded-3xl border bg-white p-6"
              style={{ borderColor: palette.border }}
            >
              <h2 className="font-display text-2xl font-semibold">
                Add Wishlist Item
              </h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <input
                  required
                  value={giftTitle}
                  onChange={(e) => setGiftTitle(e.target.value)}
                  placeholder="Item name (e.g. Samsung Microwave)"
                  className="rounded-xl border px-3.5 py-2.5 text-sm"
                  style={{ borderColor: palette.border }}
                />
                <input
                  type="number"
                  value={giftPrice}
                  onChange={(e) => setGiftPrice(e.target.value)}
                  placeholder="Estimated price (₦)"
                  className="rounded-xl border px-3.5 py-2.5 text-sm"
                  style={{ borderColor: palette.border }}
                />
                <input
                  value={giftCategory}
                  onChange={(e) => setGiftCategory(e.target.value)}
                  placeholder="Category"
                  className="rounded-xl border px-3.5 py-2.5 text-sm"
                  style={{ borderColor: palette.border }}
                />
                <input
                  value={giftDesc}
                  onChange={(e) => setGiftDesc(e.target.value)}
                  placeholder="Preferred brand, size, or colour"
                  className="rounded-xl border px-3.5 py-2.5 text-sm sm:col-span-2"
                  style={{ borderColor: palette.border }}
                />
                <input
                  value={giftStoreUrl}
                  onChange={(e) => setGiftStoreUrl(e.target.value)}
                  placeholder="Store link (optional)"
                  className="rounded-xl border px-3.5 py-2.5 text-sm"
                  style={{ borderColor: palette.border }}
                />
                <div className="flex items-center gap-2 sm:col-span-2">
                  <input
                    value={giftImage}
                    onChange={(e) => setGiftImage(e.target.value)}
                    placeholder="Photo URL or upload"
                    className="flex-1 rounded-xl border px-3.5 py-2.5 text-sm"
                    style={{ borderColor: palette.border }}
                  />
                  <label
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold"
                    style={{
                      backgroundColor: palette.accentSoft,
                      color: palette.accent,
                    }}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingGiftImg ? "Uploading..." : "Upload Photo"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleImageUpload(f, setGiftImage, setUploadingGiftImg);
                      }}
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-full px-5 py-2.5 text-xs font-bold"
                  style={{
                    backgroundColor: palette.accent,
                    color: palette.accentOnText,
                  }}
                >
                  Add Item
                </button>
              </div>
            </form>

            <div
              className="rounded-3xl border bg-white p-6"
              style={{ borderColor: palette.border }}
            >
              <h3 className="font-display text-xl font-semibold">
                Wishlist ({wishlistGifts.length})
              </h3>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {wishlistGifts.map((g) => (
                  <div
                    key={g.id}
                    className="overflow-hidden rounded-2xl border"
                    style={{
                      backgroundColor: palette.bg,
                      borderColor: palette.border,
                    }}
                  >
                    <img
                      src={g.imageUrl}
                      alt={g.title}
                      className="h-40 w-full object-cover"
                    />
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-bold">{g.title}</p>
                          <p
                            className="text-xs font-semibold"
                            style={{ color: palette.accent }}
                          >
                            {formatNgn(g.estimatedPriceNgn)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteGift(g.id)}
                          className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                          aria-label="Delete gift"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="mt-2 text-xs" style={{ color: palette.muted }}>
                        Pledged: {g.quantityPledged} / {g.quantityNeeded}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div
              className="rounded-3xl border bg-white p-6"
              style={{ borderColor: palette.border }}
            >
              <h3 className="font-display text-xl font-semibold">
                Guest Pledges &amp; Off-List Gifts ({bundle.pledges.length})
              </h3>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {bundle.pledges.map((p) => (
                  <div
                    key={p.id}
                    className="flex gap-4 rounded-2xl border p-4"
                    style={{
                      backgroundColor: palette.bg,
                      borderColor: palette.border,
                    }}
                  >
                    {p.customItemImageUrl && (
                      <img
                        src={p.customItemImageUrl}
                        alt={p.giftTitle}
                        className="h-20 w-20 shrink-0 rounded-xl object-cover"
                      />
                    )}
                    <div className="min-w-0 flex-1 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold">{p.giftTitle}</span>
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase"
                          style={{
                            backgroundColor: palette.accentSoft,
                            color: palette.accent,
                          }}
                        >
                          {p.pledgeType.replace("_", " ")}
                        </span>
                        {p.paymentStatus === "paid" && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                            Paid
                          </span>
                        )}
                      </div>
                      <p className="mt-1" style={{ color: palette.muted }}>
                        From <strong>{p.guestName}</strong> ({p.guestPhone})
                        {p.isAnonymous ? " · Anonymous publicly" : ""}
                      </p>
                      {p.amountNgn > 0 && (
                        <p
                          className="mt-0.5 font-semibold"
                          style={{ color: palette.accent }}
                        >
                          Value: {formatNgn(p.amountNgn)}
                        </p>
                      )}
                      {p.promisedDate && (
                        <p className="mt-0.5" style={{ color: palette.muted }}>
                          Date: {p.promisedDate}
                        </p>
                      )}
                      {p.note && (
                        <p className="mt-1 italic" style={{ color: palette.muted }}>
                          &ldquo;{p.note}&rdquo;
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ================= CASH GIFTS ================= */}
        {tab === "cash" && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-3xl border border-emerald-200 bg-emerald-50/75 p-6">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                  Received Online (Auto-Settled)
                </p>
                <p className="mt-2 font-display text-3xl font-bold text-emerald-900">
                  {formatNgn(paidCash)}
                </p>
              </div>
              <div
                className="rounded-3xl border bg-white p-6"
                style={{ borderColor: palette.border }}
              >
                <p
                  className="text-xs font-bold uppercase tracking-wider"
                  style={{ color: palette.muted }}
                >
                  Pledged for Later
                </p>
                <p className="mt-2 font-display text-3xl font-bold">
                  {formatNgn(pledgedCash)}
                </p>
              </div>
            </div>

            <div
              className="rounded-3xl border bg-white p-6"
              style={{ borderColor: palette.border }}
            >
              <h2 className="font-display text-2xl font-semibold">Cash Gift Log</h2>
              <div className="mt-4 space-y-3">
                {bundle.cashGifts.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4"
                    style={{
                      backgroundColor: palette.bg,
                      borderColor: palette.border,
                    }}
                  >
                    <div>
                      <p className="font-bold">
                        {c.guestName}{" "}
                        {c.isAnonymous && (
                          <span className="text-xs font-normal" style={{ color: palette.muted }}>
                            (Anonymous publicly)
                          </span>
                        )}
                      </p>
                      <p className="text-xs" style={{ color: palette.muted }}>
                        {c.guestPhone} · {c.guestEmail}
                        {c.promisedDate ? ` · Planned: ${c.promisedDate}` : ""}
                      </p>
                      {c.message && (
                        <p className="mt-1 text-xs italic" style={{ color: palette.muted }}>
                          &ldquo;{c.message}&rdquo;
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <p
                        className="font-display text-xl font-bold"
                        style={{ color: palette.accent }}
                      >
                        {formatNgn(c.amountNgn)}
                      </p>
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          c.paymentStatus === "paid"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {c.paymentStatus}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ================= OUTFITS ================= */}
        {tab === "outfits" && (
          <div className="space-y-8">
            <form
              onSubmit={handleAddOutfit}
              className="rounded-3xl border bg-white p-6"
              style={{ borderColor: palette.border }}
            >
              <h2 className="font-display text-2xl font-semibold">
                Add Aso Ebi / Outfit Package
              </h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <input
                  required
                  value={outfitName}
                  onChange={(e) => setOutfitName(e.target.value)}
                  placeholder="Package name"
                  className="rounded-xl border px-3.5 py-2.5 text-sm"
                  style={{ borderColor: palette.border }}
                />
                <input
                  value={outfitAudience}
                  onChange={(e) => setOutfitAudience(e.target.value)}
                  placeholder="Audience (Bride's Side, Men, Friends)"
                  className="rounded-xl border px-3.5 py-2.5 text-sm"
                  style={{ borderColor: palette.border }}
                />
                <input
                  required
                  type="number"
                  value={outfitPrice}
                  onChange={(e) => setOutfitPrice(e.target.value)}
                  placeholder="Price (₦)"
                  className="rounded-xl border px-3.5 py-2.5 text-sm"
                  style={{ borderColor: palette.border }}
                />
                <input
                  value={outfitSizes}
                  onChange={(e) => setOutfitSizes(e.target.value)}
                  placeholder="Options / sizes (comma-separated)"
                  className="rounded-xl border px-3.5 py-2.5 text-sm sm:col-span-2"
                  style={{ borderColor: palette.border }}
                />
                <input
                  type="date"
                  value={outfitDeadline}
                  onChange={(e) => setOutfitDeadline(e.target.value)}
                  className="rounded-xl border px-3.5 py-2.5 text-sm"
                  style={{ borderColor: palette.border }}
                />
                <input
                  value={outfitDesc}
                  onChange={(e) => setOutfitDesc(e.target.value)}
                  placeholder="Fabric details, yards included, pickup details"
                  className="rounded-xl border px-3.5 py-2.5 text-sm sm:col-span-3"
                  style={{ borderColor: palette.border }}
                />
                <div className="flex items-center gap-2 sm:col-span-2">
                  <input
                    value={outfitImage}
                    onChange={(e) => setOutfitImage(e.target.value)}
                    placeholder="Fabric photo URL or upload"
                    className="flex-1 rounded-xl border px-3.5 py-2.5 text-sm"
                    style={{ borderColor: palette.border }}
                  />
                  <label
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold"
                    style={{
                      backgroundColor: palette.accentSoft,
                      color: palette.accent,
                    }}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingOutfitImg ? "Uploading..." : "Upload Photo"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleImageUpload(f, setOutfitImage, setUploadingOutfitImg);
                      }}
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-full px-5 py-2.5 text-xs font-bold"
                  style={{
                    backgroundColor: palette.accent,
                    color: palette.accentOnText,
                  }}
                >
                  Add Outfit
                </button>
              </div>
            </form>

            <div className="grid gap-4 md:grid-cols-3">
              {bundle.outfits.map((o) => (
                <div
                  key={o.id}
                  className="overflow-hidden rounded-3xl border bg-white"
                  style={{ borderColor: palette.border }}
                >
                  <img
                    src={o.imageUrl}
                    alt={o.name}
                    className="h-44 w-full object-cover"
                  />
                  <div className="p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span
                          className="text-[10px] font-bold uppercase tracking-wider"
                          style={{ color: palette.accent }}
                        >
                          {o.audienceTag}
                        </span>
                        <h3 className="font-display text-lg font-semibold">{o.name}</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteOutfit(o.id)}
                        className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                        aria-label="Delete outfit"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="mt-2 font-display text-xl font-bold">
                      {formatNgn(o.priceNgn)}
                    </p>
                    <p className="mt-1 text-xs" style={{ color: palette.muted }}>
                      Sold: {o.soldQuantity} / {o.stockQuantity}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div
              className="rounded-3xl border bg-white p-6"
              style={{ borderColor: palette.border }}
            >
              <h3 className="font-display text-xl font-semibold">
                Outfit Bookings ({bundle.outfitOrders.length})
              </h3>
              <div className="mt-4 space-y-3">
                {bundle.outfitOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 text-sm"
                    style={{ backgroundColor: palette.bg }}
                  >
                    <div>
                      <p className="font-bold">
                        {ord.guestName} · {ord.quantity}× {ord.outfitName}
                      </p>
                      <p className="text-xs" style={{ color: palette.muted }}>
                        {ord.sizeOrOption} · {ord.guestPhone}
                        {ord.deliveryNote ? ` · ${ord.deliveryNote}` : ""}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold" style={{ color: palette.accent }}>
                        {formatNgn(ord.totalAmountNgn)}
                      </p>
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
                        {ord.paymentStatus}
                      </span>
                    </div>
                  </div>
                ))}
                {bundle.outfitOrders.length === 0 && (
                  <p className="text-sm" style={{ color: palette.muted }}>
                    No outfit bookings yet.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
