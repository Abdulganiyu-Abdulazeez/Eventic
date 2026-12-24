"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarPlus,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Gift,
  Heart,
  ImagePlus,
  Landmark,
  Menu,
  MessageCircle,
  Palette,
  Pause,
  Play,
  Plus,
  Ticket,
  Upload,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  formatNgn,
  type FullEventBundle,
  type GiftItem,
  type OutfitItem,
  type RsvpRecord,
} from "@/lib/types";
import { colourName, deriveEventPalette, paletteVars } from "@/lib/theme-engine";
import {
  realImage,
  WALL_COPY,
  getTemplate,
  parseTradition,
  templatesFor,
  guestGroupsFor,
  isTemplateId,
  resolveDesign,
  type TemplateId,
  EVENT_TIME_ZONE,
} from "@/lib/event-design";
import { getTierEntitlements } from "@/lib/plan-tiers";
import { startDirectCheckout } from "@/lib/checkout-client";
import { EventCursorEffect } from "@/components/event/EventCursorEffect";
import { PhoneBar } from "@/components/event/PhoneBar";
import { GrandMotionStage } from "@/components/event/GrandMotionStage";
import { EventHero } from "@/components/event/EventHero";
import { EventOpening } from "@/components/event/EventOpening";
import { EventProgramme } from "@/components/event/EventProgramme";
import { FlyerArt, MainPicture, PictureOrType } from "./Flyer";
import { uploadFile } from "@/lib/upload-client";
import { DuasWall } from "@/components/event/DuasWall";
import { Heading } from "@/components/event/Heading";
import { momentOf, momentWords } from "@/lib/event-moment";
import { onColours } from "@/lib/colour-channel";
import { applyLook, type Preview } from "@/lib/showcase";
import { useDemoTour } from "@/components/event/useDemoTour";
import { useEventMotion } from "@/components/event/useEventMotion";
import {
  Magnetic,
  OriginDialog,
  OriginMenu,
  ProgressButton,
  SkeletonImage,
  SquashToggle,
  TabPills,
  VelocityTilt,
  type PillItem,
} from "@/components/motion/kit";
import { VelvetWall } from "@/components/event/Curtain";
import { Domes, FrameDefs, OutfitCloth, Weave } from "@/components/event/ornaments";
import "@/components/event/event-templates.css";
import "@/components/event/event-scenes.css";

const GIFT_TABS: PillItem<"wishlist" | "cash">[] = [
  { id: "wishlist", label: "Gift list" },
  { id: "cash", label: "Contribute" },
];
const CASH_TABS: PillItem<"instant_pay" | "pledge">[] = [
  { id: "instant_pay", label: "Pay now" },
  { id: "pledge", label: "Promise for later" },
];

type SectionKey =
  | "welcome"
  | "when"
  | "programme"
  | "duas"
  | "attire"
  | "gifts"
  | "rsvp"
  | "contacts";

/** Every template tells the day in its own order. */
const SECTION_ORDER: Record<TemplateId, SectionKey[]> = {
  velvet: ["welcome", "when", "programme", "rsvp", "duas", "attire", "gifts", "contacts"],
  loom: ["welcome", "when", "programme", "rsvp", "attire", "duas", "gifts", "contacts"],
  mihrab: ["duas", "when", "rsvp", "programme", "welcome", "attire", "gifts", "contacts"],
  garden: ["welcome", "programme", "when", "rsvp", "duas", "attire", "gifts", "contacts"],
  carnival: ["when", "rsvp", "programme", "welcome", "gifts", "attire", "duas", "contacts"],
};

/** "2027-02-05" becomes "Friday 5 February". */
function sayDay(day: string): string {
  const d = new Date(day.length === 10 ? `${day}T12:00:00+01:00` : day);
  return Number.isNaN(d.getTime())
    ? day
    : d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: EVENT_TIME_ZONE }).replace(",", "");
}

function buildIcsFile(bundle: FullEventBundle): string {
  const start = new Date(bundle.event.eventDate);
  const end = new Date(start.getTime() + 4 * 60 * 60 * 1000);
  const fmt = (d: Date) =>
    d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Eventic//Event Pass//EN",
    "BEGIN:VEVENT",
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${bundle.event.title} (${bundle.event.hashtag})`,
    `LOCATION:${bundle.event.venueName}, ${bundle.event.venueAddress}, ${bundle.event.city}`,
    `DESCRIPTION:${bundle.event.subtitle}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

function buildGoogleCalendarUrl(bundle: FullEventBundle): string {
  const start = new Date(bundle.event.eventDate);
  const end = new Date(start.getTime() + 4 * 60 * 60 * 1000);
  const fmt = (d: Date) =>
    d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `${bundle.event.title} (${bundle.event.hashtag})`,
    dates: `${fmt(start)}/${fmt(end)}`,
    location: `${bundle.event.venueName}, ${bundle.event.venueAddress}, ${bundle.event.city}`,
    details: bundle.event.subtitle,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function PublicEventSite({
  initialBundle,
  preview = {},
}: {
  initialBundle: FullEventBundle;
  preview?: Preview;
}) {
  const router = useRouter();
  const [stored, setBundle] = useState<FullEventBundle>(initialBundle);
  const bundle = useMemo(() => applyLook(stored, preview.look), [stored, preview.look]);
  const isDemo = Boolean(bundle.event.isDemo);
  const embed = isDemo && Boolean(preview.embed);
  useDemoTour(embed);
  // A host with this page open beside the dashboard sees the colours change as they pick
  const slug = initialBundle.event.slug;
  useEffect(
    () =>
      onColours(slug, ({ primaryColor, secondaryColor }) =>
        setBundle((b) => ({
          ...b,
          event: {
            ...b.event,
            primaryColor,
            secondaryColor,
            colorSwatches: b.event.colorSwatches.map((sw, i) => {
              const hex = [primaryColor, secondaryColor][i];
              return hex && hex !== sw.hex ? { ...sw, hex, colorName: colourName(hex) } : sw;
            }),
          },
        }))
      ),
    [slug]
  );

  function handleBackToPlatform() {
    if (
      typeof window !== "undefined" &&
      document.referrer &&
      document.referrer.startsWith(window.location.origin) &&
      !document.referrer.includes("/dashboard")
    ) {
      router.back();
      return;
    }
    router.push("/");
  }
  const palette = useMemo(
    () =>
      deriveEventPalette(
        bundle.event.primaryColor,
        bundle.event.secondaryColor
      ),
    [bundle.event.primaryColor, bundle.event.secondaryColor]
  );
  const tierEntitlements = useMemo(
    () => getTierEntitlements(bundle.event.planTier),
    [bundle.event.planTier]
  );

  const [curtainOpen, setCurtainOpen] = useState(
    tierEntitlements.canUseWelcomeCurtain && bundle.event.enableWelcomeCurtain
  );
  const [drawerOpen, setDrawerOpen] = useState(false);

  // ?template= lets hosts preview a design before saving it, and drives the demo switcher
  const [templateOverride, setTemplateOverride] = useState<TemplateId | null>(
    isTemplateId(preview.template) ? preview.template : null
  );
  const traditionOverride = parseTradition(preview.faith) ?? null;
  const design = useMemo(
    () => resolveDesign(bundle.event, templateOverride, traditionOverride),
    [bundle.event, templateOverride, traditionOverride]
  );
  const template = design.template;
  // The page changes its words by itself when the day arrives, and again when it has passed
  const [clock, setClock] = useState(() => momentOf(initialBundle.event.eventDate, Date.now()));
  useEffect(() => {
    const look = () => setClock(momentOf(bundle.event.eventDate, Date.now()));
    look();
    const t = setInterval(look, 30_000);
    return () => clearInterval(t);
  }, [bundle.event.eventDate]);
  const moment = preview.when ?? clock;
  const words = momentWords(bundle.event, moment);
  const domes = design.tradition === "muslim";
  const rootRef = useRef<HTMLDivElement>(null);
  const [entered, setEntered] = useState(!curtainOpen);
  useEventMotion(rootRef, template, entered);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  // Gifts section tabs: the wishlist is the default; "#cash-gift" links open the cash tab directly
  const [giftPanel, setGiftPanel] = useState<"wishlist" | "cash">("wishlist");
  const [toast, setToast] = useState<string | null>(null);

  // Optional background audio player
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioMuted, setAudioMuted] = useState(false);

  // Gift registry controls
  const [giftSort, setGiftSort] = useState<
    "featured" | "price_asc" | "price_desc" | "available"
  >("featured");
  const [selectedGift, setSelectedGift] = useState<GiftItem | null>(null);
  const [pledgeStep, setPledgeStep] = useState<"choose" | "item" | "cash">("choose");
  const [pledgeName, setPledgeName] = useState("");
  const [pledgePhone, setPledgePhone] = useState("");
  const [pledgeEmail, setPledgeEmail] = useState("");
  const [pledgeDate, setPledgeDate] = useState("");
  const [pledgeAnon, setPledgeAnon] = useState(false);
  const [pledgeCashAmount, setPledgeCashAmount] = useState("");
  const [pledgeBusy, setPledgeBusy] = useState(false);

  // Custom off-list gift modal
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [customItemName, setCustomItemName] = useState("");
  const [customItemImage, setCustomItemImage] = useState("");
  const [customGuestName, setCustomGuestName] = useState("");
  const [customGuestPhone, setCustomGuestPhone] = useState("");
  const [customNote, setCustomNote] = useState("");
  const [customDate, setCustomDate] = useState("");
  const [customAnon, setCustomAnon] = useState(false);
  const [uploadingCustomPhoto, setUploadingCustomPhoto] = useState(false);
  const [customBusy, setCustomBusy] = useState(false);

  // Side cash gift panel
  const [cashMode, setCashMode] = useState<"instant_pay" | "pledge">("instant_pay");
  const [cashAmount, setCashAmount] = useState("25000");
  const [cashName, setCashName] = useState("");
  const [cashEmail, setCashEmail] = useState("");
  const [cashPhone, setCashPhone] = useState("");
  const [cashDate, setCashDate] = useState("");
  const [cashMessage, setCashMessage] = useState("");
  const [cashAnon, setCashAnon] = useState(false);
  const [cashBusy, setCashBusy] = useState(false);
  const [cashDoneMsg, setCashDoneMsg] = useState<string | null>(null);

  // Outfit booking modal
  const [selectedOutfit, setSelectedOutfit] = useState<OutfitItem | null>(null);
  const [outfitSize, setOutfitSize] = useState("");
  const [outfitQty, setOutfitQty] = useState(1);
  const [outfitGuestName, setOutfitGuestName] = useState("");
  const [outfitGuestEmail, setOutfitGuestEmail] = useState("");
  const [outfitGuestPhone, setOutfitGuestPhone] = useState("");
  const [outfitDeliveryNote, setOutfitDeliveryNote] = useState("");

  // RSVP form
  const [rsvpName, setRsvpName] = useState("");
  const [rsvpPhone, setRsvpPhone] = useState("");
  const [rsvpEmail, setRsvpEmail] = useState("");
  const [rsvpCount, setRsvpCount] = useState(1);
  const guestGroups = guestGroupsFor(bundle.event.eventType);
  const [rsvpSide, setRsvpSide] = useState(guestGroups[0]);
  const [rsvpNote, setRsvpNote] = useState("");
  const [rsvpBusy, setRsvpBusy] = useState(false);
  const [confirmedRsvp, setConfirmedRsvp] = useState<RsvpRecord | null>(null);

  const [outfitBusy, setOutfitBusy] = useState(false);

  // Handle return redirect from hosted payment page (?reference=EVT_...)
  // Automatically retries verification directly against server + Paystack verify endpoint
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("reference") || params.get("trxref");
    if (!ref) return;

    const storageKey = `eventic_pending_guest_${ref}`;
    const raw = sessionStorage.getItem(storageKey);

    (async () => {
      const pending = raw
        ? (JSON.parse(raw) as {
            endpoint: string;
            body: Record<string, unknown>;
            successMessage: string;
          })
        : null;

      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const verifyRes = await fetch("/api/paystack/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              reference: ref,
              eventSlug: bundle.event.slug,
              payload: pending?.body,
            }),
          });
          const verifyData = await verifyRes.json();

          if (verifyData.verified) {
            // If server ledger didn't already fulfill (e.g. legacy local flow), post fallback once
            if (pending && !verifyData.fulfilledEntityId && !verifyData.alreadyFulfilled) {
              await fetch(pending.endpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...pending.body, paystackReference: ref }),
              }).catch(() => {});
            }
            sessionStorage.removeItem(storageKey);
            await refreshEvent();
            closeCurtain();
            showToast(pending?.successMessage || "Payment confirmed! Thank you.");
            window.history.replaceState({}, "", window.location.pathname);
            return;
          }

          if (verifyData.state === "verifying" && attempt < 3) {
            await new Promise((r) => setTimeout(r, 1500 * attempt));
            continue;
          }

          if (verifyData.state === "verifying") {
            closeCurtain();
            showToast(
              `Confirming payment (${ref}) with the bank. Please refresh shortly — do not pay twice.`
            );
            return;
          }

          closeCurtain();
          showToast(verifyData.message || "Payment was not completed.");
          window.history.replaceState({}, "", window.location.pathname);
          return;
        } catch {
          if (attempt < 3) {
            await new Promise((r) => setTimeout(r, 1500 * attempt));
            continue;
          }
          closeCurtain();
          showToast(
            `Network hiccup confirming ref ${ref}. Refresh this page in a moment — your payment reference is safe.`
          );
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setSelectedGift(null);
        setCustomModalOpen(false);
        setSelectedOutfit(null);
        setDrawerOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function closeCurtain() {
    setCurtainOpen(false);
    setEntered(true);
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  async function refreshEvent() {
    const res = await fetch(`/api/events/${bundle.event.slug}`);
    if (res.ok) {
      const data = await res.json();
      setBundle(data.bundle);
    }
  }

  const formattedDate = useMemo(() => {
    const d = new Date(bundle.event.eventDate);
    return d.toLocaleDateString("en-NG", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: EVENT_TIME_ZONE,
    });
  }, [bundle.event.eventDate]);

  const formattedTime = useMemo(() => {
    const d = new Date(bundle.event.eventDate);
    return d.toLocaleTimeString("en-NG", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: EVENT_TIME_ZONE,
    });
  }, [bundle.event.eventDate]);

  const sortedGifts = useMemo(() => {
    const list = [...bundle.gifts];
    if (giftSort === "price_asc") {
      return list.sort((a, b) => a.estimatedPriceNgn - b.estimatedPriceNgn);
    }
    if (giftSort === "price_desc") {
      return list.sort((a, b) => b.estimatedPriceNgn - a.estimatedPriceNgn);
    }
    if (giftSort === "available") {
      return list.sort((a, b) => {
        const aTaken = a.quantityPledged >= a.quantityNeeded ? 1 : 0;
        const bTaken = b.quantityPledged >= b.quantityNeeded ? 1 : 0;
        return aTaken - bTaken;
      });
    }
    return list;
  }, [bundle.gifts, giftSort]);

  const availableWishlistCount = bundle.gifts.filter(
    (g) => !g.isCustomGuestGift && g.quantityPledged < g.quantityNeeded
  ).length;
  const totalWishlistCount = bundle.gifts.filter((g) => !g.isCustomGuestGift).length;

  const groupedContacts = useMemo(() => {
    const map = new Map<string, typeof bundle.event.contacts>();
    for (const c of bundle.event.contacts) {
      const list = map.get(c.side) ?? [];
      list.push(c);
      map.set(c.side, list);
    }
    return Array.from(map.entries());
  }, [bundle.event.contacts]);

  const publicWishes = useMemo(() => {
    return bundle.cashGifts
      .filter((c) => c.message && c.message.trim().length > 0)
      .map((c) => ({
        id: c.id,
        author: c.isAnonymous ? "A Loving Guest" : c.guestName,
        message: c.message!.trim(),
      }));
  }, [bundle.cashGifts]);

  function toggleAudioPlay() {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().then(() => setAudioPlaying(true)).catch(() => {});
    } else {
      el.pause();
      setAudioPlaying(false);
    }
  }

  function toggleAudioMute() {
    const el = audioRef.current;
    if (!el) return;
    el.muted = !el.muted;
    setAudioMuted(el.muted);
  }

  function openGiftModal(gift: GiftItem) {
    setSelectedGift(gift);
    setPledgeStep("choose");
    setPledgeCashAmount(String(gift.estimatedPriceNgn || 25000));
  }

  async function handleSubmitItemPledge(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedGift) return;
    setPledgeBusy(true);
    try {
      const res = await fetch(`/api/events/${bundle.event.slug}/gifts/pledge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          giftItemId: selectedGift.id,
          pledgeType: "item",
          guestName: pledgeName,
          guestPhone: pledgePhone,
          guestEmail: pledgeEmail,
          amountNgn: selectedGift.estimatedPriceNgn,
          promisedDate: pledgeDate || undefined,
          isAnonymous: pledgeAnon,
          paymentStatus: "pledged",
        }),
      });
      if (!res.ok) throw new Error("Could not save pledge.");
      await refreshEvent();
      setSelectedGift(null);
      setPledgeName("");
      setPledgePhone("");
      setPledgeEmail("");
      showToast(`"${selectedGift.title}" has been reserved for you.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save your pledge. Try again.");
    } finally {
      setPledgeBusy(false);
    }
  }

  async function handlePayGiftCashValue(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedGift) return;
    const amount = Number(pledgeCashAmount) || selectedGift.estimatedPriceNgn;
    if (amount < 100) return;

    const giftRef = selectedGift;
    const pledgeBody = {
      giftItemId: giftRef.id,
      pledgeType: "cash_value",
      guestName: pledgeName,
      guestPhone: pledgePhone,
      guestEmail: pledgeEmail,
      amountNgn: amount,
      isAnonymous: pledgeAnon,
      paymentStatus: "paid",
    };

    setPledgeBusy(true);
    try {
      const result = await startDirectCheckout({
        email: pledgeEmail || "guest@eventic.ng",
        amountNgn: amount,
        eventSlug: bundle.event.slug,
        prefix: "EVT_GIFT",
        kind: "wishlist_cash",
        payload: pledgeBody,
        returnTo: `/${bundle.event.slug}`,
        onBeforeRedirect: (ref) => {
          sessionStorage.setItem(
            `eventic_pending_guest_${ref}`,
            JSON.stringify({
              endpoint: `/api/events/${bundle.event.slug}/gifts/pledge`,
              body: pledgeBody,
              successMessage: `Your contribution for "${giftRef.title}" is confirmed!`,
            })
          );
        },
      });

      if (!result.redirected) {
        await fetch(`/api/events/${bundle.event.slug}/gifts/pledge`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...pledgeBody, paystackReference: result.reference }),
        });
        await refreshEvent();
        setSelectedGift(null);
        setPledgeName("");
        setPledgePhone("");
        setPledgeEmail("");
        showToast(`Your contribution for "${giftRef.title}" is confirmed.`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not start online checkout.");
    } finally {
      setPledgeBusy(false);
    }
  }

  async function handleCustomPhotoUpload(file: File) {
    setUploadingCustomPhoto(true);
    try {
      setCustomItemImage(await uploadFile(file));
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Photo upload failed.");
    } finally {
      setUploadingCustomPhoto(false);
    }
  }

  async function handleSubmitCustomGift(e: React.FormEvent) {
    e.preventDefault();
    if (!customItemName.trim() || !customGuestName.trim() || !customGuestPhone.trim()) {
      return;
    }
    setCustomBusy(true);
    try {
      const res = await fetch(`/api/events/${bundle.event.slug}/gifts/pledge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pledgeType: "custom_item",
          customItemName,
          customItemImageUrl: customItemImage || undefined,
          guestName: customGuestName,
          guestPhone: customGuestPhone,
          promisedDate: customDate || undefined,
          note: customNote,
          isAnonymous: customAnon,
          paymentStatus: "pledged",
        }),
      });
      if (!res.ok) throw new Error("Failed to add gift.");
      await refreshEvent();
      setCustomModalOpen(false);
      setCustomItemName("");
      setCustomItemImage("");
      setCustomGuestName("");
      setCustomGuestPhone("");
      setCustomNote("");
      showToast("Your gift has been added to the list.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not add your gift. Try again.");
    } finally {
      setCustomBusy(false);
    }
  }

  async function handleCashGiftSubmit(e: React.FormEvent) {
    e.preventDefault();
    const amount = Number(cashAmount);
    if (!cashName.trim() || !cashPhone.trim() || !amount || amount < 100) return;
    if (!cashMessage.trim()) {
      showToast("Please add a short description or message for the celebrant.");
      return;
    }

    if (cashMode === "instant_pay") {
      const cashBody = {
        guestName: cashName,
        guestEmail: cashEmail || "guest@eventic.ng",
        guestPhone: cashPhone,
        amountNgn: amount,
        giftMode: "instant_pay",
        isAnonymous: cashAnon,
        message: cashMessage,
        paymentStatus: "paid",
      };
      setCashBusy(true);
      try {
        const result = await startDirectCheckout({
          email: cashEmail || "guest@eventic.ng",
          amountNgn: amount,
          eventSlug: bundle.event.slug,
          prefix: "EVT_CASH",
          kind: "cash_gift",
          payload: cashBody,
          returnTo: `/${bundle.event.slug}`,
          onBeforeRedirect: (ref) => {
            sessionStorage.setItem(
              `eventic_pending_guest_${ref}`,
              JSON.stringify({
                endpoint: `/api/events/${bundle.event.slug}/cash-gifts`,
                body: cashBody,
                successMessage: `Thank you, ${cashName}! Your cash gift of ${formatNgn(amount)} is confirmed.`,
              })
            );
          },
        });

        if (!result.redirected) {
          await fetch(`/api/events/${bundle.event.slug}/cash-gifts`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...cashBody, paystackReference: result.reference }),
          });
          await refreshEvent();
          setCashDoneMsg(
            `Thank you, ${cashName}. Your gift of ${formatNgn(amount)} has been confirmed.`
          );
          setCashName("");
          setCashEmail("");
          setCashPhone("");
          setCashMessage("");
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Could not start online payment.");
      } finally {
        setCashBusy(false);
      }
      return;
    }

    setCashBusy(true);
    try {
      const res = await fetch(`/api/events/${bundle.event.slug}/cash-gifts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guestName: cashName,
          guestEmail: cashEmail || "guest@eventic.ng",
          guestPhone: cashPhone,
          amountNgn: amount,
          giftMode: "pledge",
          promisedDate: cashDate || undefined,
          isAnonymous: cashAnon,
          message: cashMessage,
          paymentStatus: "pledged",
        }),
      });
      if (res.ok) {
        await refreshEvent();
        setCashDoneMsg(
          `Thank you, ${cashName}. Your pledge of ${formatNgn(amount)} is recorded.${
            bundle.event.bankDetails?.accountNumber
              ? ` Transfer details: ${bundle.event.bankDetails.bankName} — ${bundle.event.bankDetails.accountNumber} (${bundle.event.bankDetails.accountName}).`
              : ""
          }`
        );
        setCashName("");
        setCashEmail("");
        setCashPhone("");
        setCashMessage("");
      }
    } finally {
      setCashBusy(false);
    }
  }

  function openOutfitModal(outfit: OutfitItem) {
    setSelectedOutfit(outfit);
    setOutfitSize(outfit.availableSizes[0] || "Standard");
    setOutfitQty(1);
  }

  async function handleBookOutfitSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedOutfit || !outfitGuestName.trim() || !outfitGuestPhone.trim()) return;

    const targetOutfit = selectedOutfit;
    const total = targetOutfit.priceNgn * outfitQty;
    const orderBody = {
      outfitItemId: targetOutfit.id,
      guestName: outfitGuestName,
      guestEmail: outfitGuestEmail || "guest@eventic.ng",
      guestPhone: outfitGuestPhone,
      sizeOrOption: outfitSize,
      quantity: outfitQty,
      deliveryNote: outfitDeliveryNote,
      paymentStatus: "paid",
    };

    setOutfitBusy(true);
    try {
      const result = await startDirectCheckout({
        email: outfitGuestEmail || "guest@eventic.ng",
        amountNgn: total,
        eventSlug: bundle.event.slug,
        prefix: "EVT_ASO",
        kind: "aso_ebi",
        payload: orderBody,
        returnTo: `/${bundle.event.slug}`,
        onBeforeRedirect: (ref) => {
          sessionStorage.setItem(
            `eventic_pending_guest_${ref}`,
            JSON.stringify({
              endpoint: `/api/events/${bundle.event.slug}/outfits/order`,
              body: orderBody,
              successMessage: `Outfit booked: ${targetOutfit.name}!`,
            })
          );
        },
      });

      if (!result.redirected) {
        await fetch(`/api/events/${bundle.event.slug}/outfits/order`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...orderBody, paystackReference: result.reference }),
        });
        await refreshEvent();
        setSelectedOutfit(null);
        setOutfitGuestName("");
        setOutfitGuestEmail("");
        setOutfitGuestPhone("");
        setOutfitDeliveryNote("");
        showToast(`Booked: ${targetOutfit.name}.`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not start outfit checkout.");
    } finally {
      setOutfitBusy(false);
    }
  }

  async function handleRsvpSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!rsvpName.trim() || !rsvpPhone.trim()) return;
    setRsvpBusy(true);
    try {
      const res = await fetch(`/api/events/${bundle.event.slug}/rsvps`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guestName: rsvpName,
          guestPhone: rsvpPhone,
          guestEmail: rsvpEmail,
          guestsCount: rsvpCount,
          partySide: rsvpSide,
          dietaryOrNote: rsvpNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "RSVP failed");
      setConfirmedRsvp(data.rsvp);
      await refreshEvent();
      showToast("Seat saved. Keep your code handy.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save your seat. Try again.");
    } finally {
      setRsvpBusy(false);
    }
  }

  function handleDownloadIcs() {
    const ics = buildIcsFile(bundle);
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${bundle.event.slug}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const totalSeatsBooked = bundle.rsvps.reduce((s, r) => s + r.guestsCount, 0);
  const remainingSlots = Math.max(0, bundle.event.guestCapacity - totalSeatsBooked);

  // Per-section visibility flags controlled by the host from the Host Dashboard
  const showDirections = bundle.event.enableDirections !== false;
  const showSchedule = bundle.event.enableSchedule !== false;
  const showDressCode = bundle.event.enableDressCode !== false;
  const showOutfits =
    tierEntitlements.canUseAsoEbi &&
    bundle.event.enableOutfitBooking &&
    bundle.outfits.length > 0;
  const showAttireSection = showDressCode || showOutfits;
  const showGifts = bundle.event.enableGifts !== false;
  const showCash = Boolean(bundle.event.enableCashGifts);
  const showGiftsSection = showGifts || showCash;
  // Nobody books a seat for a day that has passed
  const showRsvp = bundle.event.enableRsvp !== false && moment !== "after";
  const showWishes = bundle.event.enableWishes !== false && publicWishes.length > 0;
  const showDuas = design.enableDuas || design.prayers.length > 0 || showWishes;
  const showContacts = bundle.event.enableContacts !== false;
  const activeGiftPanel: "wishlist" | "cash" =
    !showGifts ? "cash" : !showCash ? "wishlist" : giftPanel;

  useEffect(() => {
    function syncFromHash() {
      if (window.location.hash === "#cash-gift") openGiftPanel("cash");
    }
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function openGiftPanel(panel: "wishlist" | "cash") {
    setGiftPanel(panel);
    setDrawerOpen(false);
    requestAnimationFrame(() => {
      document.getElementById("gifts")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  const navLinks: Array<[string, string]> = [
    ["#when", "Venue"],
    ...((showSchedule ? [["#programme", "Programme"]] : []) as Array<[string, string]>),
    ...((showDuas ? [["#duas", WALL_COPY[design.wallWord].title]] : []) as Array<[string, string]>),
    ...((showAttireSection ? [["#attire", "What to wear"]] : []) as Array<[string, string]>),
    ...((showGifts ? [["#gifts", "Gifts"]] : []) as Array<[string, string]>),
    ...((showCash ? [["#cash-gift", "Contribute"]] : []) as Array<[string, string]>),
    ...((showContacts && groupedContacts.length > 0 ? [["#contacts", "Contacts"]] : []) as Array<
      [string, string]
    >),
  ];

  function followLink(e: React.MouseEvent, href: string) {
    if (href === "#cash-gift" || href === "#gifts") {
      e.preventDefault();
      openGiftPanel(href === "#cash-gift" ? "cash" : "wishlist");
    } else {
      setDrawerOpen(false);
    }
  }

  const giftFoot = (gift: GiftItem, isTaken: boolean) => (
    <div className="ev-gift-foot">
      {gift.estimatedPriceNgn > 0 && <span className="ev-gift-price">{formatNgn(gift.estimatedPriceNgn)}</span>}
      {isTaken ? (
        <span className="font-semibold">{gift.isCustomGuestGift ? "On its way" : "Taken, thank you"}</span>
      ) : (
        <button type="button" onClick={() => openGiftModal(gift)} className="ev-btn mk-press">
          <Gift className="h-4 w-4" />
          Pledge this gift
        </button>
      )}
    </div>
  );

  const sections: Record<SectionKey, React.ReactNode> = {
    welcome: (
      <section id="welcome" className="ev-sec">
        {template === "velvet" && <VelvetWall />}
        <div className="ev-wrap ev-welcome">
          <blockquote key={words.text} data-headline>
            {words.text}
          </blockquote>
          <p>{words.from}</p>
          {moment === "day" && (
            <a href="#when" className="ev-btn mk-press">
              Find the venue
            </a>
          )}
          {moment === "after" && showDuas && (
            <a href="#duas" className="ev-btn mk-press">
              {`Leave a ${WALL_COPY[design.wallWord].one}`}
            </a>
          )}
        </div>
      </section>
    ),
    when: (
      <section id="when" className="ev-venue">
        {realImage(bundle.event.venueImageUrl) ? (
          <SkeletonImage className="ev-venue-photo" alt="" src={bundle.event.venueImageUrl!} />
        ) : (
          <div className="ev-venue-photo">
            <FlyerArt bare template={template} uid="venue" shape="banner" look={1} main="" className="h-full w-full" />
          </div>
        )}
        <div className="ev-wrap">
          <Heading>{bundle.event.venueName}</Heading>
          <dl className="ev-facts">
            <div>
              <dt>Date</dt>
              <dd>{formattedDate}</dd>
            </div>
            <div>
              <dt>Time</dt>
              <dd>
                {formattedTime}
                {bundle.event.eventEndTime ? ` to ${bundle.event.eventEndTime}` : ""}
              </dd>
            </div>
            <div>
              <dt>Address</dt>
              <dd>
                <small>
                  {bundle.event.venueAddress}, {bundle.event.city}
                </small>
              </dd>
            </div>
            {showDirections && bundle.event.publicTransportDirections && (
              <div>
                <dt>Getting there</dt>
                <dd>
                  <small>{bundle.event.publicTransportDirections}</small>
                </dd>
              </div>
            )}
          </dl>
          {showDirections && bundle.event.mapUrl && (
            <div className="mt-9">
              <Magnetic>
                <a href={bundle.event.mapUrl} target="_blank" rel="noreferrer" className="ev-btn mk-press">
                  <span className="mag-label">
                    Open in Google Maps
                    <ExternalLink className="h-4 w-4" />
                  </span>
                </a>
              </Magnetic>
            </div>
          )}
        </div>
      </section>
    ),
    programme: showSchedule && (
      <EventProgramme items={bundle.schedule.filter((s) => !s.isHidden)} template={template} />
    ),
    duas: showDuas && (
      <DuasWall
        event={bundle.event}
        design={design}
        duas={bundle.duas ?? []}
        wishes={showWishes ? publicWishes : []}
        onDuas={(duas) => setBundle((b) => ({ ...b, duas }))}
        recitations={bundle.recitations ?? {}}
        onRecited={(id, total) => setBundle((b) => ({ ...b, recitations: { ...b.recitations, [id]: total } }))}
        practice={embed}
        notify={showToast}
      />
    ),
    attire: showAttireSection && (
      <section id="attire" className="ev-sec ev-tone-alt">
        <div className="ev-wrap">
          <Heading note={showDressCode ? bundle.event.dressCodeNote : undefined}>
            {showDressCode ? bundle.event.dressCodeTitle || "What to wear" : "Matching outfits"}
          </Heading>
          {showDressCode && (
            <div className="ev-cloths">
              {bundle.event.colorSwatches.map((sw) => (
                <div key={`${sw.label}-${sw.hex}`} className="ev-cloth">
                  <i style={{ "--cloth": sw.hex } as React.CSSProperties} aria-hidden="true" />
                  <b>{sw.colorName.startsWith("#") ? colourName(sw.hex) : sw.colorName}</b>
                  <span>{sw.label}</span>
                </div>
              ))}
            </div>
          )}
          {showOutfits && (
            <div className={showDressCode ? "mt-20" : ""}>
              <h3 className="ev-h2" style={{ fontSize: "clamp(1.6rem, 3.4vw, 2.6rem)" }}>
                Book your matching outfit
              </h3>
              <div className="mt-6 grid gap-6 md:grid-cols-3">
                {bundle.outfits.map((outfit) => {
                  const left = Math.max(0, outfit.stockQuantity - outfit.soldQuantity);
                  return (
                    <div
                      key={outfit.id}
                      className="flex flex-col justify-between overflow-hidden ev-panel" data-reveal
                    >
                      <div>
                        <div className="relative h-56 overflow-hidden">
                          {realImage(outfit.imageUrl) ? (
                            <SkeletonImage src={outfit.imageUrl} alt={outfit.name} className="h-full" />
                          ) : (
                            <OutfitCloth id={`o-${outfit.id}`} name={outfit.name} />
                          )}
                          <span
                            className="absolute left-4 top-4 rounded-full px-3 py-1 text-sm font-bold text-white backdrop-blur-sm"
                            style={{ backgroundColor: `${palette.curtainBg}cc` }}
                          >
                            {outfit.audienceTag}
                          </span>
                        </div>
                        <div className="p-5">
                          <h4 className="font-display text-lg font-semibold">
                            {outfit.name}
                          </h4>
                          <p
                            className="mt-1.5 text-xs leading-relaxed"
                            style={{ color: palette.muted }}
                          >
                            {outfit.description}
                          </p>
                          <div className="mt-4 flex items-center justify-between">
                            <span
                              className="font-display text-2xl font-bold"
                              style={{ color: palette.accent }}
                            >
                              {formatNgn(outfit.priceNgn)}
                            </span>
                            <span className="text-sm font-semibold" style={{ color: palette.muted }}>
                              {left} left
                            </span>
                          </div>
                          {outfit.orderDeadline && (
                            <p className="mt-1 text-sm" style={{ color: palette.muted }}>
                              Order by {sayDay(outfit.orderDeadline)}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="px-5 pb-5">
                        <button
                          type="button"
                          disabled={left <= 0}
                          onClick={() => openOutfitModal(outfit)}
                          className="w-full ev-btn mk-press text-sm font-bold transition hover:opacity-90 disabled:opacity-40"
                          style={{
                            backgroundColor: palette.accent,
                            color: palette.accentOnText,
                          }}
                        >
                          {left > 0 ? "Book & Pay" : "Sold Out"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>
    ),
    gifts: showGiftsSection && (
      <section id="gifts" className="ev-sec">
        <div className="ev-wrap">
          <Heading
            note={
              showGifts && showCash
                ? "Pledge something from the list, bring a gift of your own, or contribute towards one."
                : showCash
                ? "Contribute now, or promise it for a later date."
                : "Pledge something from the list, or bring a gift of your own."
            }
          >
            {`Gifts for ${bundle.event.celebrantNames}`}
          </Heading>

          {activeGiftPanel === "wishlist" && bundle.event.enableCustomGifts && (
              <button
                type="button"
                onClick={() => setCustomModalOpen(true)}
                className="ev-btn ev-btn-ghost mk-press"
              >
                <ImagePlus className="h-4 w-4" />
                Add a gift that is not listed
              </button>
          )}

          {/* Gift Item / Cash Gift tabs (Gift Item is the default) */}
          <span id="cash-gift" className="block scroll-mt-24" aria-hidden="true" />
          {showGifts && showCash && (
            <div className="mt-8">
              <TabPills
                label="Gift options"
                className="inline-flex gap-1 rounded-full bg-[var(--ui-deep)] p-1.5"
                tabClassName="px-6 py-3 font-semibold"
                active={activeGiftPanel}
                onChange={setGiftPanel}
                items={GIFT_TABS}
              />
            </div>
          )}

          <div className="mt-8 grid gap-8 lg:grid-cols-12">
            {/* Wishlist Grid */}
            {activeGiftPanel === "wishlist" && (
            <div className="space-y-5 lg:col-span-12">
              <div
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl ev-panel px-4 py-3"
                style={{ borderColor: palette.border }}
              >
                <p className="text-xs font-bold">
                  <span style={{ color: palette.accent }}>{availableWishlistCount}</span> of{" "}
                  {totalWishlistCount} wishlist items available
                </p>
                <select
                  value={giftSort}
                  onChange={(e) => setGiftSort(e.target.value as typeof giftSort)}
                  className="rounded-full border bg-transparent px-3 py-1.5 text-xs font-semibold outline-none"
                  style={{ borderColor: palette.border }}
                >
                  <option value="featured">Sort: Featured</option>
                  <option value="available">Sort: Available first</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                </select>
              </div>

              {template === "mihrab" && <FrameDefs />}
              <div className={`ev-gifts-${template}`}>
                {sortedGifts.map((gift) => {
                  const isTaken = gift.quantityPledged >= gift.quantityNeeded;
                  const card = (
                    <article className="ev-gift" data-taken={isTaken && !gift.isCustomGuestGift} data-reveal={template === "carnival" ? undefined : ""} key={gift.id}>
                      <PictureOrType
                        src={gift.imageUrl}
                        alt={gift.title}
                        word={gift.category}
                        template={template}
                        uid={gift.id}
                        className="ev-gift-pic"
                      />
                      <div className="ev-gift-body">
                        <div className="ev-gift-text">
                          <h3>{gift.title}</h3>
                          <p className="ev-gift-note">
                            {gift.isCustomGuestGift ? `From ${gift.submittedByName || "a guest"}` : gift.description}
                          </p>
                        </div>
                        {template !== "velvet" && giftFoot(gift, isTaken)}
                      </div>
                      {template === "velvet" && giftFoot(gift, isTaken)}
                    </article>
                  );
                  return template === "carnival" ? (
                    <VelocityTilt key={gift.id} returnHome className="h-full">
                      {card}
                    </VelocityTilt>
                  ) : (
                    card
                  );
                })}
              </div>
            </div>
            )}

            {/* Cash Gift Panel */}
            {activeGiftPanel === "cash" && (
              <div className="mx-auto w-full max-w-xl lg:col-span-12">
                <div
                  className="rounded-[2rem] ev-panel p-6 shadow-sm"
                  style={{ borderColor: palette.border }}
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: palette.accent,
                        color: palette.accentOnText,
                      }}
                    >
                      <Gift className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-display text-xl font-semibold">
                        Contribute to a gift
                      </h3>
                      <p className="text-xs" style={{ color: palette.muted }}>
                        Pay by card through Paystack, or promise it for later
                      </p>
                    </div>
                  </div>

                  <TabPills
                    label="How to contribute"
                    className="mt-5 inline-flex gap-1 rounded-full bg-[var(--ui-deep)] p-1.5"
                    tabClassName="px-5 py-2.5 text-sm font-semibold"
                    active={cashMode}
                    onChange={(m) => {
                      setCashMode(m);
                      setCashDoneMsg(null);
                    }}
                    items={CASH_TABS}
                  />

                  {cashDoneMsg ? (
                    <div className="mt-5 rounded-2xl bg-emerald-400/15 p-4 text-xs leading-relaxed text-emerald-100">
                      <p className="font-bold">Recorded</p>
                      <p className="mt-1">{cashDoneMsg}</p>
                      <button
                        type="button"
                        onClick={() => setCashDoneMsg(null)}
                        className="mt-3 font-bold underline"
                      >
                        Contribute again
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleCashGiftSubmit} className="mt-5 space-y-3.5">
                      <div>
                        <label
                          className="text-sm font-semibold"
                          style={{ color: palette.muted }}
                        >
                          Amount (₦)
                        </label>
                        <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                          {[10000, 25000, 50000, 100000].map((amt) => (
                            <button
                              key={amt}
                              type="button"
                              onClick={() => setCashAmount(String(amt))}
                              className="rounded-xl border py-1.5 text-sm font-bold transition"
                              style={
                                Number(cashAmount) === amt
                                  ? {
                                      backgroundColor: palette.accent,
                                      borderColor: palette.accent,
                                      color: palette.accentOnText,
                                    }
                                  : { borderColor: palette.border }
                              }
                            >
                              ₦{amt / 1000}k
                            </button>
                          ))}
                        </div>
                        <input
                          type="number"
                          required
                          min={500}
                          value={cashAmount}
                          onChange={(e) => setCashAmount(e.target.value)}
                          placeholder="Custom amount"
                          className="mt-2 w-full rounded-xl border px-3.5 py-2.5 text-sm font-bold outline-none"
                          style={{ borderColor: palette.border }}
                        />
                      </div>

                      <input
                        required
                        value={cashName}
                        onChange={(e) => setCashName(e.target.value)}
                        placeholder="Full name *"
                        className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
                        style={{ borderColor: palette.border }}
                      />

                      <div className="grid grid-cols-2 gap-2">
                        <input
                          required
                          type="tel"
                          value={cashPhone}
                          onChange={(e) => setCashPhone(e.target.value)}
                          placeholder="Phone *"
                          className="w-full rounded-xl border px-3.5 py-2.5 text-xs outline-none"
                          style={{ borderColor: palette.border }}
                        />
                        <input
                          type="email"
                          required={cashMode === "instant_pay"}
                          value={cashEmail}
                          onChange={(e) => setCashEmail(e.target.value)}
                          placeholder="Email *"
                          className="w-full rounded-xl border px-3.5 py-2.5 text-xs outline-none"
                          style={{ borderColor: palette.border }}
                        />
                      </div>

                      {cashMode === "pledge" && (
                        <div>
                          <label className="text-sm font-semibold" style={{ color: palette.muted }}>
                            When you plan to give
                          </label>
                          <input
                            type="date"
                            value={cashDate}
                            onChange={(e) => setCashDate(e.target.value)}
                            className="mt-1 w-full rounded-xl border px-3.5 py-2 text-xs outline-none"
                            style={{ borderColor: palette.border }}
                          />
                        </div>
                      )}

                      <div>
                        <label
                          className="mb-1 block text-sm font-semibold"
                          style={{ color: palette.muted }}
                        >
                          Your message to them *
                        </label>
                        <textarea
                          required
                          rows={2}
                          value={cashMessage}
                          onChange={(e) => setCashMessage(e.target.value)}
                          placeholder="e.g. From Uncle Segun & Family — Wishing you joy! *"
                          className="w-full rounded-xl border px-3.5 py-2 text-xs outline-none"
                          style={{ borderColor: palette.border }}
                        />
                      </div>

                      <span className="flex items-center gap-3 text-sm" style={{ color: palette.muted }}>
                        <SquashToggle checked={cashAnon} onChange={setCashAnon} label="Hide my name publicly" />
                        Hide my name publicly
                      </span>

                      <ProgressButton
                        type="submit"
                        busy={cashBusy}
                        className="ev-btn w-full"
                      >
                        {cashMode === "instant_pay" ? (
                          <>
                            <CreditCard className="h-4 w-4" />
                            Pay {formatNgn(Number(cashAmount) || 0)} Now
                          </>
                        ) : (
                          <>
                            <Heart className="h-4 w-4" />
                            Record my promise
                          </>
                        )}
                      </ProgressButton>
                    </form>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    ),
    rsvp: showRsvp && (
      <section id="rsvp" className="ev-sec ev-tone-rich">
        <div
          className="ev-wrap"
          style={{ borderColor: palette.border }}
        >
          {confirmedRsvp ? (
            <div className="py-4 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-400/20 text-emerald-200">
                <CheckCircle2 className="h-9 w-9" />
              </div>
              <h2 className="ev-h2 mt-4">Your seat is saved</h2>
              <p className="mt-2 text-sm" style={{ color: palette.muted }}>
                We have reserved {confirmedRsvp.guestsCount} seat
                {confirmedRsvp.guestsCount > 1 ? "s" : ""} for{" "}
                <strong>{confirmedRsvp.guestName}</strong>.
              </p>

              <VelocityTilt returnHome className="mx-auto mt-8 max-w-sm">
                <div className="ev-pass">
                  <p className="font-semibold">{bundle.event.title}</p>
                  <p className="mt-1 text-sm">
                    {formattedDate}, {formattedTime}
                  </p>
                  <p className="mt-6 font-display text-4xl">{confirmedRsvp.accessCode}</p>
                  <p className="mt-10 text-sm">
                    Show this code at the door. {confirmedRsvp.partySide}, {confirmedRsvp.guestsCount}{" "}
                    {confirmedRsvp.guestsCount === 1 ? "seat" : "seats"}.
                  </p>
                </div>
              </VelocityTilt>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <a
                  href={buildGoogleCalendarUrl(bundle)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 ev-btn mk-press"
                  style={{
                    backgroundColor: palette.accent,
                    color: palette.accentOnText,
                  }}
                >
                  <CalendarPlus className="h-4 w-4" />
                  Add to Google Calendar
                </a>
                <button
                  type="button"
                  onClick={handleDownloadIcs}
                  className="inline-flex items-center gap-2 ev-btn ev-btn-ghost mk-press"
                  style={{ borderColor: palette.border }}
                >
                  Download .ics File
                </button>
              </div>
            </div>
          ) : (
            <div className={`ev-book ev-book-${template}`}>
              {template === "loom" && (
                <div className="ev-book-art" aria-hidden="true">
                  <Weave id="book" strips={14} />
                </div>
              )}
              <div className="ev-book-intro">
                <h2 className="ev-h2" data-headline>
                  {template === "garden" ? "We would love to come" : "Will you be there?"}
                </h2>
                <p className="mt-4 max-w-md leading-relaxed">
                  Save your seats so there is a chair and a plate for you. You get a code to show at the door.
                </p>
                {bundle.event.rsvpDeadline && (
                  <p className="ev-book-by">Please reply by {sayDay(bundle.event.rsvpDeadline)}</p>
                )}
              </div>

              <form onSubmit={handleRsvpSubmit} className="ev-book-form space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-sm font-semibold">Full Name *</label>
                    <input
                      required
                      value={rsvpName}
                      onChange={(e) => setRsvpName(e.target.value)}
                      placeholder="Chinedu Okeke"
                      className="mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
                      style={{ borderColor: palette.border }}
                    />
                  </div>
                  <div>
                    <label className="text-sm font-semibold">Phone Number *</label>
                    <input
                      required
                      type="tel"
                      value={rsvpPhone}
                      onChange={(e) => setRsvpPhone(e.target.value)}
                      placeholder="0803 123 4567"
                      className="mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
                      style={{ borderColor: palette.border }}
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="text-sm font-semibold">Email (Optional)</label>
                    <input
                      type="email"
                      value={rsvpEmail}
                      onChange={(e) => setRsvpEmail(e.target.value)}
                      placeholder="you@email.com"
                      className="mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
                      style={{ borderColor: palette.border }}
                    />
                  </div>
                  <div>
                    <label className="text-sm font-semibold">Seats</label>
                    <select
                      value={rsvpCount}
                      onChange={(e) => setRsvpCount(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
                      style={{ borderColor: palette.border }}
                    >
                      {[1, 2, 3, 4, 5, 6].map((n) => (
                        <option key={n} value={n}>
                          {n} {n === 1 ? "Seat" : "Seats"}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-sm font-semibold">Guest Group</label>
                    <select
                      value={rsvpSide}
                      onChange={(e) => setRsvpSide(e.target.value)}
                      className="mt-1 w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
                      style={{ borderColor: palette.border }}
                    >
                      {guestGroups.map((grp) => (
                        <option key={grp} value={grp}>
                          {grp}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-sm font-semibold">Dietary or Seating Note</label>
                  <input
                    value={rsvpNote}
                    onChange={(e) => setRsvpNote(e.target.value)}
                    placeholder="Optional note..."
                    className="mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
                    style={{ borderColor: palette.border }}
                  />
                </div>

                <ProgressButton
                  type="submit"
                  busy={rsvpBusy}
                  className="ev-btn w-full"
                >
                  <Ticket className="h-4 w-4" />
                  Save my seat
                </ProgressButton>
              </form>
            </div>
          )}
        </div>
      </section>
    ),
    contacts: showContacts && groupedContacts.length > 0 && (
        <section id="contacts" className="ev-sec">
          <div className="ev-wrap">
            <Heading>Who to ask</Heading>
            <div className="mt-8 grid gap-5 md:grid-cols-2">
              {groupedContacts.map(([side, people]) => (
                <div
                  key={side}
                  className="ev-panel p-6"
                  style={{ borderColor: palette.border }}
                >
                  <p
                    className="text-sm font-bold "
                    style={{ color: palette.accent }}
                  >
                    {side}
                  </p>
                  <div className="mt-4 space-y-3">
                    {people.map((person) => {
                      const cleanNum = person.phone.replace(/[^\d]/g, "");
                      return (
                        <div
                          key={`${person.name}-${person.phone}`}
                          className="flex items-center justify-between gap-3 rounded-2xl p-3.5"
                          style={{ backgroundColor: palette.bg }}
                        >
                          <div>
                            <p className="font-semibold">{person.name}</p>
                            <p className="text-sm" style={{ color: palette.muted }}>
                              {person.role ? `${person.role} · ` : ""}
                              {person.phone}
                            </p>
                          </div>
                          <a
                            href={`https://wa.me/${cleanNum}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-4 min-h-[44px] text-sm font-bold text-white"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            WhatsApp
                          </a>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
    ),
  };

  return (
    <Domes.Provider value={domes}>
    <div
      ref={rootRef}
      className="ev ui-deep"
      data-template={template}
      data-embed={embed || undefined} data-domes={domes || undefined}
      data-lock={curtainOpen}
      style={paletteVars(palette) as React.CSSProperties}
    >
      <link rel="stylesheet" href={getTemplate(template, design.tradition).fontsHref} precedence="default" />
      <div className="ev-progress" data-progress aria-hidden="true" />

      {/* Grand plan: ambient particles and the event-matched cursor */}
      {tierEntitlements.canUseMotionEffects && (
        <>
          <GrandMotionStage template={template} eventType={bundle.event.eventType} colors={[palette.accent, palette.secondary, palette.ink]} />
          <EventCursorEffect
            demo={embed}
            eventType={bundle.event.eventType}
            primaryColor={palette.accent}
            secondaryColor={palette.secondary}
          />
        </>
      )}

      {tierEntitlements.canUseWelcomeCurtain && curtainOpen && (
        <EventOpening
          event={bundle.event}
          template={template}
          dateLabel={formattedDate}
          hasMusic={Boolean(bundle.event.audioUrl)}
          onOpenStart={() => {
            setEntered(true);
            if (!embed) audioRef.current?.play().then(() => setAudioPlaying(true)).catch(() => {});
          }}
          onOpened={closeCurtain}
          still={embed}
          corner={
            isDemo && !embed && (
              <button type="button" onClick={handleBackToPlatform} className="ev-chip mk-press">
                <ArrowLeft className="h-4 w-4" />
                Eventic
              </button>
            )
          }
        />
      )}

      {toast && (
        <div className="ev-toast" role="status">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          {toast}
        </div>
      )}

      <header className="ev-nav" data-solid={scrolled}>
        <div className="flex items-center gap-2">
          {isDemo && !embed && (
            <button type="button" onClick={handleBackToPlatform} className="ev-chip mk-press" aria-label="Back to Eventic">
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <a href="#hero" className="ev-chip">
            {bundle.event.hashtag}
          </a>
          {isDemo && !embed && (
            <OriginMenu
              align="start"
              triggerLabel="Try another design"
              triggerClassName="ev-chip"
              trigger={
                <>
                  <Palette className="h-4 w-4" />
                  <span className="max-sm:!hidden">{getTemplate(template, design.tradition).name}</span>
                </>
              }
              items={templatesFor(design.tradition).map((t) => ({
                label: t.name,
                onSelect: () => {
                  setTemplateOverride(t.id);
                  window.scrollTo({ top: 0, behavior: "instant" });
                },
              }))}
            />
          )}
        </div>
        <nav className="ev-links" aria-label="Sections">
          {navLinks.map(([href, label]) => (
            <a key={href} href={href} onClick={(e) => followLink(e, href)}>
              {label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {showRsvp && (
            <Magnetic className="max-sm:!hidden">
              <a href="#rsvp" className="ev-chip mk-press" style={{ background: palette.accent, color: palette.accentOnText }}>
                <span className="mag-label">Book your seat</span>
              </a>
            </Magnetic>
          )}
          <button type="button" onClick={() => setDrawerOpen(true)} className="ev-chip ev-burger mk-press" aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </header>

      <PhoneBar
        template={template}
        canBook={showRsvp}
        booked={Boolean(confirmedRsvp)}
        onGifts={showGiftsSection ? () => openGiftPanel(showGifts ? "wishlist" : "cash") : undefined}
      />

      {drawerOpen && (
        <div className="ev-drawer" role="dialog" aria-modal="true" aria-label="Menu">
          <div>
            <div className="flex items-center justify-between">
              <span className="font-semibold">{bundle.event.hashtag}</span>
              <button type="button" autoFocus onClick={() => setDrawerOpen(false)} aria-label="Close menu" className="ev-chip mk-press">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="mt-8">
              {[...navLinks, ...((showRsvp ? [["#rsvp", "Book your seat"]] : []) as Array<[string, string]>)].map(
                ([href, label]) => (
                  <a key={href} href={href} onClick={(e) => followLink(e, href)}>
                    {label}
                  </a>
                )
              )}
            </nav>
          </div>
          <Link href="/" className="mt-8 underline underline-offset-4">
            {isDemo ? "Back to Eventic" : "Create your own event"}
          </Link>
        </div>
      )}

      {/* Remounts with the template so scroll scenes are always built on clean markup */}
      <div key={template} className="ev-body">
        <EventHero
          event={bundle.event}
          moment={moment}
          template={template}
          showRsvp={showRsvp}
          showGifts={showGiftsSection}
          onGifts={() => openGiftPanel(showGifts ? "wishlist" : "cash")}
          sideNav={
            <nav className="ev-sidenav" aria-label="Sections">
              {navLinks.map(([href, label]) => (
                <a key={href} href={href} onClick={(e) => followLink(e, href)}>
                  {label}
                </a>
              ))}
            </nav>
          }
        />
        <div className="min-w-0">
          {template === "loom" && (
            <MainPicture event={bundle.event} template="loom" shape="banner" uid="loom" className="ev-loom-photo" />
          )}
          {(template === "mihrab" && !domes ? SECTION_ORDER.velvet : SECTION_ORDER[template]).map((k) => (
            <Fragment key={k}>{sections[k]}</Fragment>
          ))}
          <footer className="ev-foot">
            {template === "velvet" && <VelvetWall />}
            <p>{bundle.event.celebrantNames}</p>
            <p className="mt-6">
              {bundle.event.hashtag}, {formattedDate}
            </p>
            <Link href="/" className="mt-3 inline-block underline underline-offset-4">
              {isDemo ? "Back to Eventic" : "Made with Eventic"}
            </Link>
          </footer>
        </div>
      </div>

      {/* ================= MODAL 1: WISHLIST PLEDGE ================= */}
      {selectedGift && (
        <OriginDialog onClose={() => setSelectedGift(null)} labelledBy="dlg-gift" className="ev-modal">
          <div>
            <div className="flex items-center justify-between border-b border-white/15 px-6 py-4">
              <div>
                <p className="text-sm font-semibold" style={{ color: palette.muted }}>
                  Pledge Gift
                </p>
                <h3 id="dlg-gift" className="font-display text-2xl">
                  {selectedGift.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedGift(null)}
                aria-label="Close gift pledge modal"
                className="rounded-full bg-white/10 p-2"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6">
              {pledgeStep === "choose" && (
                <div className="space-y-3">
                  <p className="text-sm" style={{ color: palette.muted }}>
                    Estimated price:{" "}
                    <strong style={{ color: palette.ink }}>
                      {formatNgn(selectedGift.estimatedPriceNgn)}
                    </strong>
                    . Choose how you would like to give this item:
                  </p>
                  <button
                    type="button"
                    onClick={() => setPledgeStep("item")}
                    className="flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition hover:bg-white/5"
                    style={{ borderColor: palette.border }}
                  >
                    <Gift className="mt-0.5 h-5 w-5 shrink-0" style={{ color: palette.accent }} />
                    <div>
                      <p className="text-sm font-bold">Buy the item yourself</p>
                      <p className="mt-0.5 text-sm" style={{ color: palette.muted }}>
                        We mark it as pledged so no one else duplicates it.
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPledgeStep("cash")}
                    className="flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition hover:bg-white/5"
                    style={{ borderColor: palette.border }}
                  >
                    <Landmark className="mt-0.5 h-5 w-5 shrink-0" style={{ color: palette.accent }} />
                    <div>
                      <p className="text-sm font-bold">Contribute the cost of it</p>
                      <p className="mt-0.5 text-sm" style={{ color: palette.muted }}>
                        Paid online through Paystack.
                      </p>
                    </div>
                  </button>
                </div>
              )}

              {pledgeStep === "item" && (
                <form onSubmit={handleSubmitItemPledge} className="space-y-3.5">
                  <input
                    required
                    value={pledgeName}
                    onChange={(e) => setPledgeName(e.target.value)}
                    placeholder="Full name *"
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm"
                    style={{ borderColor: palette.border }}
                  />
                  <input
                    required
                    type="tel"
                    value={pledgePhone}
                    onChange={(e) => setPledgePhone(e.target.value)}
                    placeholder="Phone number *"
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm"
                    style={{ borderColor: palette.border }}
                  />
                  <div>
                    <label className="text-sm font-semibold" style={{ color: palette.muted }}>
                      Expected delivery date (optional)
                    </label>
                    <input
                      type="date"
                      value={pledgeDate}
                      onChange={(e) => setPledgeDate(e.target.value)}
                      className="mt-1 w-full rounded-xl border px-3.5 py-2 text-sm"
                      style={{ borderColor: palette.border }}
                    />
                  </div>
                  <span className="flex items-center gap-3 text-sm" style={{ color: palette.muted }}>
                <SquashToggle checked={pledgeAnon} onChange={setPledgeAnon} label="Keep my name off the page" />
                Keep my name off the page
              </span>
                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setPledgeStep("choose")}
                      className="rounded-full border px-4 py-2.5 text-sm font-bold"
                      style={{ borderColor: palette.border }}
                    >
                      Back
                    </button>
                    <ProgressButton
                      type="submit"
                      busy={pledgeBusy}
                      className="ev-btn flex-1"
                    >
                      Confirm pledge
                    </ProgressButton>
                  </div>
                </form>
              )}

              {pledgeStep === "cash" && (
                <form onSubmit={handlePayGiftCashValue} className="space-y-3.5">
                  <input
                    required
                    value={pledgeName}
                    onChange={(e) => setPledgeName(e.target.value)}
                    placeholder="Full name *"
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm"
                    style={{ borderColor: palette.border }}
                  />
                  <input
                    required
                    type="tel"
                    value={pledgePhone}
                    onChange={(e) => setPledgePhone(e.target.value)}
                    placeholder="Phone number *"
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm"
                    style={{ borderColor: palette.border }}
                  />
                  <input
                    required
                    type="email"
                    value={pledgeEmail}
                    onChange={(e) => setPledgeEmail(e.target.value)}
                    placeholder="Email address *"
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm"
                    style={{ borderColor: palette.border }}
                  />
                  <div>
                    <label className="text-sm font-semibold" style={{ color: palette.muted }}>
                      Amount (₦)
                    </label>
                    <input
                      required
                      type="number"
                      min={500}
                      value={pledgeCashAmount}
                      onChange={(e) => setPledgeCashAmount(e.target.value)}
                      className="mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm font-bold"
                      style={{ borderColor: palette.border }}
                    />
                  </div>
                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setPledgeStep("choose")}
                      className="rounded-full border px-4 py-2.5 text-sm font-bold"
                      style={{ borderColor: palette.border }}
                    >
                      Back
                    </button>
                    <ProgressButton
                      type="submit"
                      busy={pledgeBusy}
                      className="ev-btn flex-1"
                    >
                      Pay {formatNgn(Number(pledgeCashAmount) || 0)}
                    </ProgressButton>
                  </div>
                </form>
              )}
            </div>
          </div>
        </OriginDialog>
      )}

      {/* ================= MODAL 2: OFF-LIST CUSTOM GIFT ================= */}
      {customModalOpen && (
        <OriginDialog onClose={() => setCustomModalOpen(false)} labelledBy="dlg-custom" className="ev-modal">
          <div>
            <div className="flex items-center justify-between border-b border-white/15 px-6 py-4">
              <div>
                <p
                  className="text-sm font-semibold"
                  style={{ color: palette.accent }}
                >
                  Off-List Gift
                </p>
                <h3 id="dlg-custom" className="font-display text-2xl">
                  Add Your Own Gift Item
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCustomModalOpen(false)}
                aria-label="Close custom gift modal"
                className="rounded-full bg-white/10 p-2"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitCustomGift} className="space-y-3.5 p-6">
              <p className="text-sm" style={{ color: palette.muted }}>
                Bringing something not on the list? Add the item name and photo so the hosts can
                keep track of it.
              </p>

              <input
                required
                value={customItemName}
                onChange={(e) => setCustomItemName(e.target.value)}
                placeholder="Item name *"
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm"
                style={{ borderColor: palette.border }}
              />

              <div
                className="rounded-2xl border border-dashed p-4 text-center"
                style={{ borderColor: palette.border }}
              >
                {customItemImage ? (
                  <div className="space-y-2">
                    <img
                      src={customItemImage}
                      alt="Gift preview"
                      className="mx-auto h-32 w-full rounded-xl object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setCustomItemImage("")}
                      className="text-sm font-bold text-red-300 underline"
                    >
                      Remove photo
                    </button>
                  </div>
                ) : (
                  <label className="flex cursor-pointer flex-col items-center gap-1.5 text-sm font-semibold">
                    <Upload className="h-5 w-5" style={{ color: palette.accent }} />
                    <span>
                      {uploadingCustomPhoto
                        ? "Uploading photo..."
                        : "Upload gift photo (JPG, PNG, WebP)"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleCustomPhotoUpload(f);
                      }}
                    />
                  </label>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  value={customGuestName}
                  onChange={(e) => setCustomGuestName(e.target.value)}
                  placeholder="Your full name *"
                  className="rounded-xl border px-3 py-2.5 text-sm"
                  style={{ borderColor: palette.border }}
                />
                <input
                  required
                  type="tel"
                  value={customGuestPhone}
                  onChange={(e) => setCustomGuestPhone(e.target.value)}
                  placeholder="Phone number *"
                  className="rounded-xl border px-3 py-2.5 text-sm"
                  style={{ borderColor: palette.border }}
                />
              </div>

              <input
                type="date"
                value={customDate}
                onChange={(e) => setCustomDate(e.target.value)}
                className="w-full rounded-xl border px-3.5 py-2 text-sm"
                style={{ borderColor: palette.border }}
              />

              <textarea
                rows={2}
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                placeholder="Note (e.g. dropping at reception table)"
                className="w-full rounded-xl border px-3.5 py-2 text-sm"
                style={{ borderColor: palette.border }}
              />

              <span className="flex items-center gap-3 text-sm" style={{ color: palette.muted }}>
                <SquashToggle checked={customAnon} onChange={setCustomAnon} label="Keep my name off the page" />
                Keep my name off the page
              </span>

              <ProgressButton
                type="submit"
                busy={customBusy}
                disabled={uploadingCustomPhoto}
                className="ev-btn w-full"
              >
                <Plus className="h-4 w-4" />
                Add gift to the list
              </ProgressButton>
            </form>
          </div>
        </OriginDialog>
      )}

      {/* ================= MODAL 3: OUTFIT BOOKING ================= */}
      {selectedOutfit && (
        <OriginDialog onClose={() => setSelectedOutfit(null)} labelledBy="dlg-outfit" className="ev-modal">
          <div>
            <div className="flex items-center justify-between border-b border-white/15 px-6 py-4">
              <div>
                <p
                  className="text-sm font-semibold"
                  style={{ color: palette.accent }}
                >
                  {selectedOutfit.audienceTag}
                </p>
                <h3 id="dlg-outfit" className="font-display text-2xl">
                  {selectedOutfit.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOutfit(null)}
                aria-label="Close outfit booking modal"
                className="rounded-full bg-white/10 p-2"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleBookOutfitSubmit} className="space-y-3.5 p-6">
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="text-sm font-bold">Option / Size</label>
                  <select
                    value={outfitSize}
                    onChange={(e) => setOutfitSize(e.target.value)}
                    className="mt-1 w-full rounded-xl border px-3 py-2.5 text-sm font-semibold"
                    style={{ borderColor: palette.border }}
                  >
                    {selectedOutfit.availableSizes.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-sm font-bold">Qty</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={outfitQty}
                    onChange={(e) =>
                      setOutfitQty(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="mt-1 w-full rounded-xl border px-3 py-2.5 text-sm font-bold"
                    style={{ borderColor: palette.border }}
                  />
                </div>
              </div>

              <input
                required
                value={outfitGuestName}
                onChange={(e) => setOutfitGuestName(e.target.value)}
                placeholder="Full name *"
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm"
                style={{ borderColor: palette.border }}
              />

              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  type="tel"
                  value={outfitGuestPhone}
                  onChange={(e) => setOutfitGuestPhone(e.target.value)}
                  placeholder="Phone / WhatsApp *"
                  className="rounded-xl border px-3 py-2.5 text-sm"
                  style={{ borderColor: palette.border }}
                />
                <input
                  required
                  type="email"
                  value={outfitGuestEmail}
                  onChange={(e) => setOutfitGuestEmail(e.target.value)}
                  placeholder="Email *"
                  className="rounded-xl border px-3 py-2.5 text-sm"
                  style={{ borderColor: palette.border }}
                />
              </div>

              <input
                value={outfitDeliveryNote}
                onChange={(e) => setOutfitDeliveryNote(e.target.value)}
                placeholder="Pickup location or delivery address"
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm"
                style={{ borderColor: palette.border }}
              />

              <div
                className="flex items-center justify-between rounded-2xl p-3.5"
                style={{ backgroundColor: palette.bg }}
              >
                <span className="text-sm font-semibold">Total</span>
                <span
                  className="font-display text-xl font-bold"
                  style={{ color: palette.accent }}
                >
                  {formatNgn(selectedOutfit.priceNgn * outfitQty)}
                </span>
              </div>

              <ProgressButton
                type="submit"
                busy={outfitBusy}
                className="ev-btn w-full"
              >
                <CreditCard className="h-4 w-4" />
                {`Pay ${formatNgn(selectedOutfit.priceNgn * outfitQty)}`}
              </ProgressButton>
            </form>
          </div>
        </OriginDialog>
      )}

      {bundle.event.audioUrl && (
        <>
          <audio ref={audioRef} src={bundle.event.audioUrl} loop preload="none" />
          <div className="ev-music">
            <VelocityTilt className="flex items-center gap-2">
              <button type="button" onClick={toggleAudioMute} aria-label={audioMuted ? "Unmute music" : "Mute music"} className="ev-chip mk-press !px-3">
                {audioMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button type="button" onClick={toggleAudioPlay} aria-label={audioPlaying ? "Pause music" : "Play music"} className="ev-disc" data-playing={audioPlaying}>
                {audioPlaying ? <Pause className="h-4 w-4" fill="currentColor" /> : <Play className="h-4 w-4" fill="currentColor" />}
              </button>
            </VelocityTilt>
          </div>
        </>
      )}
    </div>
    </Domes.Provider>
  );
}
