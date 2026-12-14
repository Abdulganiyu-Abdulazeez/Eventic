"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  Clock,
  CreditCard,
  ExternalLink,
  Gift,
  Heart,
  ImagePlus,
  Landmark,
  MapPin,
  Menu,
  MessageCircle,
  Navigation,
  Pause,
  Play,
  Plus,
  Shirt,
  Ticket,
  Upload,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from "lucide-react";
import {
  formatNgn,
  type FullEventBundle,
  type GiftItem,
  type OutfitItem,
  type RsvpRecord,
} from "@/lib/types";
import { deriveEventPalette } from "@/lib/theme-engine";
import { getTierEntitlements } from "@/lib/plan-tiers";
import { startDirectCheckout } from "@/lib/checkout-client";
import { EventCursorEffect } from "@/components/event/EventCursorEffect";
import { GrandMotionStage } from "@/components/event/GrandMotionStage";

function useCountdown(targetIso: string) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (now === null) {
    return { ready: false, started: false, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }

  const diff = new Date(targetIso).getTime() - now;
  if (diff <= 0) {
    return { ready: true, started: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { ready: true, started: false, days, hours, minutes, seconds };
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
}: {
  initialBundle: FullEventBundle;
}) {
  const router = useRouter();
  const [bundle, setBundle] = useState<FullEventBundle>(initialBundle);
  const isDemo = Boolean(bundle.event.isDemo);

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
  const countdown = useCountdown(bundle.event.eventDate);
  const tierEntitlements = useMemo(
    () => getTierEntitlements(bundle.event.planTier),
    [bundle.event.planTier]
  );

  const [curtainOpen, setCurtainOpen] = useState(
    tierEntitlements.canUseWelcomeCurtain && bundle.event.enableWelcomeCurtain
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  // Gifts section tabs: the wishlist is the default; "#cash-gift" links open the cash tab directly
  const [giftPanel, setGiftPanel] = useState<"wishlist" | "cash">("wishlist");
  const [toast, setToast] = useState<string | null>(null);

  // Optional background audio player
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioMuted, setAudioMuted] = useState(false);

  const [openScheduleId, setOpenScheduleId] = useState<string | null>(
    bundle.schedule.find((s) => !s.isHidden)?.id ?? null
  );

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
  const [rsvpSide, setRsvpSide] = useState("Bride's Family");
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
            setCurtainOpen(false);
            showToast(pending?.successMessage || "Payment confirmed! Thank you.");
            window.history.replaceState({}, "", window.location.pathname);
            return;
          }

          if (verifyData.state === "verifying" && attempt < 3) {
            await new Promise((r) => setTimeout(r, 1500 * attempt));
            continue;
          }

          if (verifyData.state === "verifying") {
            setCurtainOpen(false);
            showToast(
              `Confirming payment (${ref}) with the bank. Please refresh shortly — do not pay twice.`
            );
            return;
          }

          setCurtainOpen(false);
          showToast(verifyData.message || "Payment was not completed.");
          window.history.replaceState({}, "", window.location.pathname);
          return;
        } catch {
          if (attempt < 3) {
            await new Promise((r) => setTimeout(r, 1500 * attempt));
            continue;
          }
          setCurtainOpen(false);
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
    });
  }, [bundle.event.eventDate]);

  const formattedTime = useMemo(() => {
    const d = new Date(bundle.event.eventDate);
    return d.toLocaleTimeString("en-NG", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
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
              successMessage: `Cash value for "${giftRef.title}" confirmed!`,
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
        showToast(`Cash value for "${giftRef.title}" confirmed.`);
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
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/uploads", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setCustomItemImage(data.url);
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
      showToast("Seat reserved. Keep your access code handy.");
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
  const showRsvp = bundle.event.enableRsvp !== false;
  const showWishes = bundle.event.enableWishes !== false;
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
    ["#when", showDirections ? "When & Directions" : "When & Where"],
    ...(showSchedule ? ([["#programme", "Order of Events"]] as Array<[string, string]>) : []),
    ...(showAttireSection
      ? ([
          [
            "#attire",
            showDressCode && showOutfits
              ? "Attire & Outfits"
              : showOutfits
              ? "Matching Outfits"
              : "Dress Code",
          ],
        ] as Array<[string, string]>)
      : []),
    ...(showGifts ? ([["#gifts", "Gift Wishlist"]] as Array<[string, string]>) : []),
    ...(showCash ? ([["#cash-gift", "Cash Gift"]] as Array<[string, string]>) : []),
    ...(showContacts && groupedContacts.length > 0
      ? ([["#contacts", "Contacts"]] as Array<[string, string]>)
      : []),
  ];

  const drawerLinks: Array<[string, string, string]> = [
    ...navLinks.map(([href, label], i) => [
      String(i + 1).padStart(2, "0"),
      href,
      label,
    ] as [string, string, string]),
    ...(showRsvp
      ? ([
          [
            String(navLinks.length + 1).padStart(2, "0"),
            "#rsvp",
            "Book a Slot",
          ],
        ] as Array<[string, string, string]>)
      : []),
  ];

  return (
    <div
      data-grand-motion-root={tierEntitlements.canUseMotionEffects ? "true" : undefined}
      className="relative min-h-screen transition-colors"
      style={{ backgroundColor: palette.bg, color: palette.ink }}
    >
      {/* Grand-tier motion graphics & sleek event-matched cursor effect */}
      {tierEntitlements.canUseMotionEffects && (
        <>
          <GrandMotionStage
            primaryColor={palette.accent}
            secondaryColor={palette.secondary}
          />
          <EventCursorEffect
            eventType={bundle.event.eventType}
            primaryColor={palette.accent}
            secondaryColor={palette.secondary}
          />
        </>
      )}

      {/* Welcome Curtain (Popular & Grand tiers) */}
      {tierEntitlements.canUseWelcomeCurtain && curtainOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center px-6 text-center text-white"
          style={{ backgroundColor: palette.curtainBg }}
        >
          {isDemo && (
            <button
              type="button"
              onClick={handleBackToPlatform}
              className="absolute left-5 top-5 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold text-white backdrop-blur-md transition hover:bg-white/20"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Eventic
            </button>
          )}
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-white/60">
            Invitation
          </p>
          <h1
            className="mt-4 font-script text-5xl sm:text-7xl"
            style={{ color: palette.secondary }}
          >
            {bundle.event.celebrantNames}
          </h1>
          <p className="mt-3 font-display text-lg text-white/85 sm:text-xl">
            {bundle.event.subtitle}
          </p>
          <p className="mt-1 text-xs uppercase tracking-widest text-white/60">
            {formattedDate} · {bundle.event.city}
          </p>

          <button
            type="button"
            onClick={() => setCurtainOpen(false)}
            className="mt-10 flex h-28 w-28 items-center justify-center rounded-full border text-xs font-bold uppercase tracking-widest text-white backdrop-blur-md transition hover:scale-105"
            style={{
              borderColor: palette.secondary,
              backgroundColor: "rgba(255,255,255,0.08)",
            }}
          >
            Tap to
            <br />
            Enter
          </button>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-full px-5 py-3 text-xs font-bold text-white shadow-2xl"
          style={{ backgroundColor: palette.curtainBg }}
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          {toast}
        </div>
      )}

      {/* Floating Pill Navbar */}
      <header className="sticky top-0 z-40 px-4 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {isDemo && (
              <button
                type="button"
                onClick={handleBackToPlatform}
                className="inline-flex items-center gap-1.5 rounded-full border bg-white/95 px-3.5 py-2 text-xs font-bold shadow-xs backdrop-blur-md transition hover:bg-white"
                style={{ color: palette.ink, borderColor: palette.border }}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
            )}
            <a
              href="#hero"
              className="rounded-full border bg-white/90 px-4 py-2 text-xs font-extrabold tracking-wider shadow-xs backdrop-blur-md"
              style={{ color: palette.accent, borderColor: palette.border }}
            >
              {bundle.event.hashtag}
            </a>
          </div>

          <nav
            className="hidden items-center gap-1 rounded-full border bg-white/90 px-2 py-1.5 text-xs font-semibold shadow-xs backdrop-blur-md lg:flex"
            style={{ borderColor: palette.border }}
          >
            {navLinks.map(([href, label]) => (
              <a
                key={href}
                href={href}
                onClick={(e) => {
                  if (href === "#cash-gift" || href === "#gifts") {
                    e.preventDefault();
                    openGiftPanel(href === "#cash-gift" ? "cash" : "wishlist");
                  }
                }}
                className="rounded-full px-3.5 py-1.5 transition hover:bg-black/5"
              >
                {label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {showRsvp && (
              <a
                href="#rsvp"
                className="hidden rounded-full px-4 py-2 text-xs font-bold shadow-xs transition hover:opacity-90 sm:inline-flex"
                style={{
                  backgroundColor: palette.accent,
                  color: palette.accentOnText,
                }}
              >
                Book a Slot
              </a>
            )}
            {showGiftsSection && (
              <a
                href={showGifts ? "#gifts" : "#cash-gift"}
                onClick={(e) => {
                  e.preventDefault();
                  openGiftPanel(showGifts ? "wishlist" : "cash");
                }}
                className="hidden rounded-full border bg-white/90 px-4 py-2 text-xs font-bold transition hover:bg-white md:inline-flex"
                style={{ borderColor: palette.accent, color: palette.accent }}
              >
                {showGifts ? "Gifts" : "Send Cash"}
              </a>
            )}
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-full border bg-white/90 shadow-xs lg:hidden"
              style={{ borderColor: palette.border }}
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs">
          <div className="flex h-full w-72 flex-col justify-between bg-white p-6 shadow-2xl">
            <div>
              <div className="flex items-center justify-between">
                <span
                  className="text-xs font-extrabold tracking-widest"
                  style={{ color: palette.accent }}
                >
                  {bundle.event.hashtag}
                </span>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded-full bg-black/5 p-2"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-8 flex flex-col gap-3">
                {drawerLinks.map(([num, href, label]) => (
                  <a
                    key={href}
                    href={href}
                    onClick={(e) => {
                      if (href === "#cash-gift" || href === "#gifts") {
                        e.preventDefault();
                        openGiftPanel(href === "#cash-gift" ? "cash" : "wishlist");
                      } else {
                        setDrawerOpen(false);
                      }
                    }}
                    className="flex items-center justify-between border-b border-black/10 pb-3 font-display text-lg font-medium"
                  >
                    <span>{label}</span>
                    <span className="font-sans text-xs opacity-50">{num}</span>
                  </a>
                ))}
              </div>
            </div>
            {isDemo ? (
              <button
                type="button"
                onClick={handleBackToPlatform}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-black/15 py-2.5 text-xs font-bold"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Eventic
              </button>
            ) : (
              <Link
                href="/"
                className="rounded-full border border-black/15 py-2.5 text-center text-xs font-bold"
              >
                Create Your Own Event
              </Link>
            )}
          </div>
        </div>
      )}

      {/* ================= HERO ================= */}
      <section id="hero" className="relative overflow-hidden px-4 pb-18 pt-6 sm:pt-12">
        <div className="mx-auto max-w-4xl">
          <div
            className="relative overflow-hidden rounded-[2.5rem] border bg-white/85 px-6 py-14 text-center shadow-xs backdrop-blur-md sm:px-14 sm:py-20"
            style={{ borderColor: palette.border }}
          >
            {/* Subtle top hairline bar using both event colours */}
            <div
              className="absolute inset-x-0 top-0 h-1.5"
              style={{
                background: `linear-gradient(90deg, ${palette.accent}, ${palette.secondary})`,
              }}
            />

            <p
              className="text-xs font-bold uppercase tracking-[0.26em]"
              style={{ color: palette.accent }}
            >
              {bundle.event.tagline}
            </p>
            <p className="mt-2 text-xs font-semibold uppercase tracking-[0.18em]" style={{ color: palette.muted }}>
              {bundle.event.subtitle}
            </p>

            <h1
              className="mt-6 font-script text-6xl leading-tight sm:text-8xl"
              style={{ color: palette.accent }}
            >
              {bundle.event.celebrantNames}
            </h1>

            <div
              className="mx-auto mt-6 flex flex-wrap items-center justify-center gap-3 text-xs font-bold uppercase tracking-widest"
              style={{ color: palette.muted }}
            >
              <span>{formattedDate}</span>
              <span>·</span>
              <span>{formattedTime}</span>
              <span>·</span>
              <span>{bundle.event.city}</span>
            </div>

            {/* Live Countdown */}
            <div className="mx-auto mt-10 max-w-md">
              {countdown.started ? (
                <p
                  className="rounded-full px-6 py-3 font-display text-lg font-semibold"
                  style={{
                    backgroundColor: palette.accent,
                    color: palette.accentOnText,
                  }}
                >
                  Today is the day
                </p>
              ) : (
                <div className="grid grid-cols-4 gap-3">
                  {[
                    [countdown.days, "Days"],
                    [countdown.hours, "Hours"],
                    [countdown.minutes, "Mins"],
                    [countdown.seconds, "Secs"],
                  ].map(([val, label]) => (
                    <div
                      key={String(label)}
                      className="rounded-2xl border px-2 py-3.5"
                      style={{
                        backgroundColor: palette.bg,
                        borderColor: palette.border,
                      }}
                    >
                      <p className="font-display text-2xl font-bold sm:text-3xl">
                        {countdown.ready ? String(val).padStart(2, "0") : "--"}
                      </p>
                      <p
                        className="mt-0.5 text-[10px] font-bold uppercase tracking-widest"
                        style={{ color: palette.muted }}
                      >
                        {label}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <a
                href="#rsvp"
                className="inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-bold shadow-md transition hover:opacity-95"
                style={{
                  backgroundColor: palette.accent,
                  color: palette.accentOnText,
                }}
              >
                <Ticket className="h-4 w-4" />
                Book Your Slot ({remainingSlots} left)
              </a>
              <a
                href="#gifts"
                className="inline-flex items-center gap-2 rounded-full border bg-white px-7 py-3.5 text-sm font-bold transition hover:bg-black/5"
                style={{ borderColor: palette.border, color: palette.ink }}
              >
                <Gift className="h-4 w-4" style={{ color: palette.accent }} />
                Pledge Gift or Send Cash
              </a>
            </div>
          </div>

          {bundle.event.prayerOrQuote && (
            <div className="mx-auto mt-10 max-w-2xl text-center">
              <p
                className="text-xs font-bold uppercase tracking-[0.22em]"
                style={{ color: palette.accent }}
              >
                {bundle.event.prayerOrQuote.eyebrow}
              </p>
              <blockquote className="mt-3 font-display text-xl italic leading-relaxed sm:text-2xl">
                &ldquo;{bundle.event.prayerOrQuote.text}&rdquo;
              </blockquote>
              {bundle.event.prayerOrQuote.source && (
                <p className="mt-2 text-xs font-semibold" style={{ color: palette.muted }}>
                  — {bundle.event.prayerOrQuote.source}
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      {/* ================= WHEN & WHERE ================= */}
      <section id="when" className="px-4 py-14">
        <div
          className="mx-auto max-w-6xl overflow-hidden rounded-[2.5rem] bg-cover bg-center p-6 text-white shadow-xl sm:p-12"
          style={{
            backgroundImage: `linear-gradient(to bottom, ${palette.curtainBg}cc, ${palette.curtainBg}eb), url(${
              bundle.event.venueImageUrl ||
              "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1600&q=80"
            })`,
          }}
        >
          <div className="max-w-xl">
            <p
              className="text-xs font-bold uppercase tracking-[0.24em]"
              style={{ color: palette.secondary }}
            >
              When &amp; Where
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">
              {showDirections ? "Venue, Time & Directions" : "Venue & Time"}
            </h2>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <div className="rounded-3xl border border-white/15 bg-white/10 p-6 backdrop-blur-md">
              <Calendar className="h-5 w-5" style={{ color: palette.secondary }} />
              <p className="mt-3 text-xs font-bold uppercase tracking-wider text-white/65">
                Date
              </p>
              <p className="mt-1 font-display text-xl font-semibold">{formattedDate}</p>
            </div>

            <div className="rounded-3xl border border-white/15 bg-white/10 p-6 backdrop-blur-md">
              <Clock className="h-5 w-5" style={{ color: palette.secondary }} />
              <p className="mt-3 text-xs font-bold uppercase tracking-wider text-white/65">
                Time
              </p>
              <p className="mt-1 font-display text-xl font-semibold">
                {formattedTime}
                {bundle.event.eventEndTime ? ` – ${bundle.event.eventEndTime}` : ""}
              </p>
            </div>

            <div className="rounded-3xl border border-white/15 bg-white/10 p-6 backdrop-blur-md">
              <MapPin className="h-5 w-5" style={{ color: palette.secondary }} />
              <p className="mt-3 text-xs font-bold uppercase tracking-wider text-white/65">
                Venue
              </p>
              <p className="mt-1 font-display text-xl font-semibold">
                {bundle.event.venueName}
              </p>
              <p className="mt-1 text-xs text-white/75">{bundle.event.venueAddress}</p>
            </div>
          </div>

          {showDirections && (
            <div className="mt-6 flex flex-col justify-between gap-4 rounded-3xl border border-white/15 bg-black/25 p-6 backdrop-blur-md md:flex-row md:items-center">
              <div className="max-w-2xl">
                <p
                  className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider"
                  style={{ color: palette.secondary }}
                >
                  <Navigation className="h-4 w-4" />
                  Getting There
                </p>
                <p className="mt-2 text-sm leading-relaxed text-white/85">
                  {bundle.event.publicTransportDirections}
                </p>
              </div>

              {bundle.event.mapUrl && (
                <a
                  href={bundle.event.mapUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-xs font-bold transition hover:opacity-90"
                  style={{ color: palette.ink }}
                >
                  Open in Google Maps
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          )}
        </div>
      </section>

      {/* ================= ORDER OF EVENTS ================= */}
      {showSchedule && (
      <section id="programme" className="px-4 py-14">
        <div className="mx-auto max-w-4xl">
          <div className="text-center">
            <p
              className="text-xs font-bold uppercase tracking-[0.24em]"
              style={{ color: palette.accent }}
            >
              Programme
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">
              Order of Events
            </h2>
          </div>

          <div className="mt-8 space-y-3">
            {bundle.schedule.filter((item) => !item.isHidden).map((item) => {
              const isOpen = openScheduleId === item.id;
              return (
                <div
                  key={item.id}
                  className="overflow-hidden rounded-3xl border bg-white transition"
                  style={{ borderColor: palette.border }}
                >
                  <button
                    type="button"
                    onClick={() => setOpenScheduleId(isOpen ? null : item.id)}
                    className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-4">
                      <span
                        className="rounded-full px-3.5 py-1 text-xs font-extrabold"
                        style={{
                          backgroundColor: palette.accent,
                          color: palette.accentOnText,
                        }}
                      >
                        {item.timeLabel}
                      </span>
                      <span className="font-display text-lg font-semibold sm:text-xl">
                        {item.title}
                      </span>
                    </div>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && item.description && (
                    <div
                      className="border-t px-6 pb-5 pt-3 text-sm leading-relaxed"
                      style={{ borderColor: palette.border, color: palette.muted }}
                    >
                      {item.description}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
      )}

      {/* ================= DRESS CODE & MATCHING OUTFITS ================= */}
      {showAttireSection && (
      <section id="attire" className="px-4 py-14">
        <div
          className="mx-auto max-w-6xl rounded-[2.5rem] border bg-white p-6 shadow-xs sm:p-12"
          style={{ borderColor: palette.border }}
        >
          {showDressCode && (
          <div className="flex flex-col items-center text-center">
            <p
              className="text-xs font-bold uppercase tracking-[0.24em]"
              style={{ color: palette.accent }}
            >
              {showOutfits ? "Attire & Matching Outfits" : "Dress Code"}
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">
              {bundle.event.dressCodeTitle}
            </h2>
            {bundle.event.dressCodeNote && (
              <p
                className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed"
                style={{ color: palette.muted }}
              >
                {bundle.event.dressCodeNote}
              </p>
            )}

            {/* Event colours: centred, large swatches */}
            <div className="mt-10 flex flex-wrap items-start justify-center gap-8 sm:gap-14">
              {bundle.event.colorSwatches.map((sw) => (
                <div
                  key={`${sw.label}-${sw.hex}`}
                  className="flex w-36 flex-col items-center text-center sm:w-44"
                >
                  <span
                    className="h-28 w-28 rounded-full border-4 border-white shadow-lg ring-1 ring-black/5 sm:h-36 sm:w-36"
                    style={{ backgroundColor: sw.hex }}
                    aria-hidden="true"
                  />
                  <p
                    className="mt-4 text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: palette.muted }}
                  >
                    {sw.label}
                  </p>
                  <p className="mt-1 font-display text-lg font-semibold">{sw.colorName}</p>
                </div>
              ))}
            </div>
          </div>
          )}

          {showOutfits && (
            <div className={showDressCode ? "mt-10" : ""}>
              <div className="flex items-center gap-2">
                <Shirt className="h-5 w-5" style={{ color: palette.accent }} />
                <h3 className="font-display text-2xl font-semibold">
                  Book Your Matching Outfit
                </h3>
              </div>

              <div className="mt-6 grid gap-6 md:grid-cols-3">
                {bundle.outfits.map((outfit) => {
                  const left = Math.max(0, outfit.stockQuantity - outfit.soldQuantity);
                  return (
                    <div
                      key={outfit.id}
                      className="flex flex-col justify-between overflow-hidden rounded-3xl border"
                      style={{
                        backgroundColor: palette.bg,
                        borderColor: palette.border,
                      }}
                    >
                      <div>
                        <div className="relative h-56 overflow-hidden">
                          <img
                            src={outfit.imageUrl}
                            alt={outfit.name}
                            className="h-full w-full object-cover"
                          />
                          <span
                            className="absolute left-4 top-4 rounded-full px-3 py-1 text-[11px] font-bold text-white backdrop-blur-sm"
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
                            <span className="text-[11px] font-semibold" style={{ color: palette.muted }}>
                              {left} left
                            </span>
                          </div>
                          {outfit.orderDeadline && (
                            <p className="mt-1 text-[11px]" style={{ color: palette.muted }}>
                              Closes {outfit.orderDeadline}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="px-5 pb-5">
                        <button
                          type="button"
                          disabled={left <= 0}
                          onClick={() => openOutfitModal(outfit)}
                          className="w-full rounded-full py-3 text-xs font-bold transition hover:opacity-90 disabled:opacity-40"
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
      )}

      {/* ================= GIFT REGISTRY + OFF-LIST + CASH ================= */}
      {showGiftsSection && (
      <section id="gifts" className="scroll-mt-20 px-4 py-14">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p
                className="text-xs font-bold uppercase tracking-[0.24em]"
                style={{ color: palette.accent }}
              >
                {showGifts && showCash ? "Gifts & Cash" : showCash ? "Cash Gifts" : "Wishlist"}
              </p>
              <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">
                {activeGiftPanel === "wishlist"
                  ? `Gift Registry for ${bundle.event.celebrantNames}`
                  : `Send a Cash Gift to ${bundle.event.celebrantNames}`}
              </h2>
              <p className="mt-2 max-w-2xl text-sm" style={{ color: palette.muted }}>
                {showGifts && showCash
                  ? "Pledge an item from the list, add a custom gift with its name and photo, or send cash directly."
                  : showCash
                  ? "Send an instant cash gift directly to the celebrant or record a pledge for later."
                  : "Pledge an item from the list or add a custom gift with its name and photo."}
              </p>
            </div>

            {activeGiftPanel === "wishlist" && bundle.event.enableCustomGifts && (
              <button
                type="button"
                onClick={() => setCustomModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-full border-2 bg-white px-5 py-3 text-xs font-bold shadow-xs transition hover:opacity-90"
                style={{ borderColor: palette.accent, color: palette.accent }}
              >
                <ImagePlus className="h-4 w-4" />
                Add Off-List Gift (Upload Photo)
              </button>
            )}
          </div>

          {/* Gift Item / Cash Gift tabs (Gift Item is the default) */}
          <span id="cash-gift" className="block scroll-mt-24" aria-hidden="true" />
          {showGifts && showCash && (
            <div
              role="tablist"
              aria-label="Gift options"
              className="mt-8 inline-flex rounded-full border bg-white p-1 shadow-xs"
              style={{ borderColor: palette.border }}
            >
              {(
                [
                  ["wishlist", "Gift Items"],
                  ["cash", "Cash Gift"],
                ] as const
              ).map(([id, label]) => {
                const active = activeGiftPanel === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setGiftPanel(id)}
                    className="rounded-full px-5 py-2 text-sm font-bold transition"
                    style={
                      active
                        ? { backgroundColor: palette.accent, color: palette.accentOnText }
                        : { color: palette.muted }
                    }
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="mt-8 grid gap-8 lg:grid-cols-12">
            {/* Wishlist Grid */}
            {activeGiftPanel === "wishlist" && (
            <div className="space-y-5 lg:col-span-12">
              <div
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white px-4 py-3"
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

              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {sortedGifts.map((gift) => {
                  const isTaken = gift.quantityPledged >= gift.quantityNeeded;
                  return (
                    <div
                      key={gift.id}
                      className="group relative h-80 overflow-hidden rounded-[2rem] border bg-black shadow-xs"
                      style={{ borderColor: palette.border }}
                    >
                      <img
                        src={gift.imageUrl}
                        alt={gift.title}
                        className={`h-full w-full object-cover transition duration-500 ${
                          isTaken && !gift.isCustomGuestGift
                            ? "opacity-55 grayscale-[45%]"
                            : "group-hover:scale-105"
                        }`}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />

                      <div className="absolute left-4 right-4 top-4 flex items-center justify-between">
                        <span className="rounded-full bg-black/55 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-sm">
                          {gift.isCustomGuestGift ? "Guest Gift" : gift.category}
                        </span>
                        {gift.estimatedPriceNgn > 0 && (
                          <span
                            className="rounded-full bg-white/95 px-3 py-1 text-xs font-extrabold"
                            style={{ color: palette.ink }}
                          >
                            {formatNgn(gift.estimatedPriceNgn)}
                          </span>
                        )}
                      </div>

                      <div className="absolute bottom-5 left-5 right-5 text-white">
                        <h3 className="font-display text-xl font-semibold leading-snug">
                          {gift.title}
                        </h3>
                        {gift.isCustomGuestGift ? (
                          <p
                            className="mt-1 text-xs font-semibold"
                            style={{ color: palette.secondary }}
                          >
                            From {gift.submittedByName || "Guest"}
                          </p>
                        ) : isTaken ? (
                          <p
                            className="mt-1 text-xs font-bold uppercase tracking-widest"
                            style={{ color: palette.secondary }}
                          >
                            Pledged
                          </p>
                        ) : (
                          <p className="mt-1 line-clamp-1 text-xs text-white/75">
                            {gift.description}
                          </p>
                        )}

                        <button
                          type="button"
                          disabled={isTaken}
                          onClick={() => openGiftModal(gift)}
                          className="mt-4 flex w-full items-center justify-center gap-2 rounded-full border px-4 py-2.5 text-xs font-bold transition disabled:cursor-not-allowed"
                          style={
                            isTaken
                              ? {
                                  borderColor: "rgba(255,255,255,0.22)",
                                  backgroundColor: "rgba(255,255,255,0.1)",
                                  color: "rgba(255,255,255,0.65)",
                                }
                              : {
                                  borderColor: palette.secondary,
                                  backgroundColor: `${palette.curtainBg}b8`,
                                  color: "#FFFFFF",
                                }
                          }
                        >
                          <Gift className="h-3.5 w-3.5" />
                          {gift.isCustomGuestGift
                            ? "Added by Guest"
                            : isTaken
                            ? "Already taken"
                            : "Pledge this gift"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            )}

            {/* Cash Gift Panel */}
            {activeGiftPanel === "cash" && (
              <div className="mx-auto w-full max-w-xl lg:col-span-12">
                <div
                  className="rounded-[2rem] border bg-white p-6 shadow-sm"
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
                      <Wallet className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-display text-xl font-semibold">
                        Send Cash Gift
                      </h3>
                      <p className="text-xs" style={{ color: palette.muted }}>
                        Pay online now or pledge for later
                      </p>
                    </div>
                  </div>

                  <div
                    className="mt-5 grid grid-cols-2 gap-2 rounded-full p-1"
                    style={{ backgroundColor: palette.bg }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setCashMode("instant_pay");
                        setCashDoneMsg(null);
                      }}
                      className={`rounded-full py-2 text-xs font-bold transition ${
                        cashMode === "instant_pay" ? "bg-white shadow-xs" : "opacity-65"
                      }`}
                      style={
                        cashMode === "instant_pay"
                          ? { color: palette.accent }
                          : undefined
                      }
                    >
                      Pay Instantly
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCashMode("pledge");
                        setCashDoneMsg(null);
                      }}
                      className={`rounded-full py-2 text-xs font-bold transition ${
                        cashMode === "pledge" ? "bg-white shadow-xs" : "opacity-65"
                      }`}
                      style={
                        cashMode === "pledge"
                          ? { color: palette.accent }
                          : undefined
                      }
                    >
                      Pledge Money
                    </button>
                  </div>

                  {cashDoneMsg ? (
                    <div className="mt-5 rounded-2xl bg-emerald-50 p-4 text-xs leading-relaxed text-emerald-900">
                      <p className="font-bold">Recorded</p>
                      <p className="mt-1">{cashDoneMsg}</p>
                      <button
                        type="button"
                        onClick={() => setCashDoneMsg(null)}
                        className="mt-3 font-bold underline"
                      >
                        Send another cash gift
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleCashGiftSubmit} className="mt-5 space-y-3.5">
                      <div>
                        <label
                          className="text-[11px] font-bold uppercase tracking-wider"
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
                              className="rounded-xl border py-1.5 text-[11px] font-bold transition"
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
                          <label className="text-[11px] font-semibold" style={{ color: palette.muted }}>
                            Planned transfer date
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
                          className="mb-1 block text-[11px] font-bold uppercase tracking-wider"
                          style={{ color: palette.muted }}
                        >
                          Transfer Description / Message *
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

                      <label className="flex items-center gap-2 text-xs" style={{ color: palette.muted }}>
                        <input
                          type="checkbox"
                          checked={cashAnon}
                          onChange={(e) => setCashAnon(e.target.checked)}
                          style={{ accentColor: palette.accent }}
                        />
                        Hide my name publicly
                      </label>

                      <button
                        type="submit"
                        disabled={cashBusy}
                        className="flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-xs font-bold shadow-md transition hover:opacity-95 disabled:opacity-60"
                        style={{
                          backgroundColor: palette.accent,
                          color: palette.accentOnText,
                        }}
                      >
                        {cashMode === "instant_pay" ? (
                          <>
                            <CreditCard className="h-4 w-4" />
                            Pay {formatNgn(Number(cashAmount) || 0)} Now
                          </>
                        ) : (
                          <>
                            <Heart className="h-4 w-4" />
                            {cashBusy ? "Saving..." : "Record Cash Pledge"}
                          </>
                        )}
                      </button>
                    </form>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
      )}

      {/* ================= RSVP / BOOK A SLOT ================= */}
      {showRsvp && (
      <section id="rsvp" className="px-4 py-14">
        <div
          className="mx-auto max-w-4xl rounded-[2.5rem] border bg-white p-6 shadow-xs sm:p-12"
          style={{ borderColor: palette.border }}
        >
          {confirmedRsvp ? (
            <div className="py-4 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-9 w-9" />
              </div>
              <h2 className="mt-4 font-display text-3xl font-semibold">
                Your Slot is Confirmed
              </h2>
              <p className="mt-2 text-sm" style={{ color: palette.muted }}>
                We have reserved {confirmedRsvp.guestsCount} seat
                {confirmedRsvp.guestsCount > 1 ? "s" : ""} for{" "}
                <strong>{confirmedRsvp.guestName}</strong>.
              </p>

              <div
                className="mx-auto mt-6 max-w-sm rounded-3xl p-6 text-white shadow-lg"
                style={{ backgroundColor: palette.curtainBg }}
              >
                <p
                  className="text-[10px] font-bold uppercase tracking-[0.24em]"
                  style={{ color: palette.secondary }}
                >
                  Entry Access Code
                </p>
                <p className="mt-2 font-mono text-3xl font-extrabold tracking-widest">
                  {confirmedRsvp.accessCode}
                </p>
                <p className="mt-2 text-xs text-white/75">
                  {bundle.event.title} · {formattedDate}
                </p>
                <p className="mt-1 text-[11px] text-white/60">
                  Show this code at check-in ({confirmedRsvp.partySide})
                </p>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <a
                  href={buildGoogleCalendarUrl(bundle)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold"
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
                  className="inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-xs font-bold hover:bg-black/5"
                  style={{ borderColor: palette.border }}
                >
                  Download .ics File
                </button>
              </div>
            </div>
          ) : (
            <div className="grid gap-8 md:grid-cols-12">
              <div className="md:col-span-5">
                <p
                  className="text-xs font-bold uppercase tracking-[0.24em]"
                  style={{ color: palette.accent }}
                >
                  RSVP · Book a Slot
                </p>
                <h2 className="mt-2 font-display text-3xl font-semibold">
                  Confirm Your Attendance
                </h2>
                <p className="mt-3 text-sm leading-relaxed" style={{ color: palette.muted }}>
                  Reserve your seats so we can plan seating and catering. You will receive your
                  check-in code right away.
                </p>
                {bundle.event.rsvpDeadline && (
                  <p
                    className="mt-4 inline-block rounded-full px-3.5 py-1.5 text-xs font-semibold"
                    style={{ backgroundColor: palette.bg, color: palette.ink }}
                  >
                    RSVP by {bundle.event.rsvpDeadline}
                  </p>
                )}
              </div>

              <form onSubmit={handleRsvpSubmit} className="space-y-4 md:col-span-7">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-bold">Full Name *</label>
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
                    <label className="text-xs font-bold">Phone Number *</label>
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
                    <label className="text-xs font-bold">Email (Optional)</label>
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
                    <label className="text-xs font-bold">Seats</label>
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
                    <label className="text-xs font-bold">Guest Group</label>
                    <select
                      value={rsvpSide}
                      onChange={(e) => setRsvpSide(e.target.value)}
                      className="mt-1 w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
                      style={{ borderColor: palette.border }}
                    >
                      <option value="Bride's Family">Bride&apos;s Family</option>
                      <option value="Groom's Family">Groom&apos;s Family</option>
                      <option value="Friends">Friends</option>
                      <option value="Colleagues">Colleagues</option>
                      <option value="General Guest">General Guest</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold">Dietary or Seating Note</label>
                  <input
                    value={rsvpNote}
                    onChange={(e) => setRsvpNote(e.target.value)}
                    placeholder="Optional note..."
                    className="mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
                    style={{ borderColor: palette.border }}
                  />
                </div>

                <button
                  type="submit"
                  disabled={rsvpBusy}
                  className="flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-sm font-bold shadow-md transition hover:opacity-95 disabled:opacity-60"
                  style={{
                    backgroundColor: palette.accent,
                    color: palette.accentOnText,
                  }}
                >
                  <Ticket className="h-4 w-4" />
                  {rsvpBusy ? "Confirming..." : "Reserve My Slot"}
                </button>
              </form>
            </div>
          )}
        </div>
      </section>
      )}

      {/* ================= GUEST WISHES ================= */}
      {showWishes && publicWishes.length > 0 && (
        <section id="wishes" className="px-4 py-12">
          <div className="mx-auto max-w-5xl">
            <div className="text-center">
              <p
                className="text-xs font-bold uppercase tracking-[0.24em]"
                style={{ color: palette.accent }}
              >
                Well Wishes
              </p>
              <h2 className="mt-2 font-display text-3xl font-semibold">
                Notes From Guests
              </h2>
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {publicWishes.slice(0, 6).map((wish) => (
                <div
                  key={wish.id}
                  className="rounded-3xl border bg-white p-5"
                  style={{ borderColor: palette.border }}
                >
                  <p className="font-display text-base italic leading-relaxed">
                    &ldquo;{wish.message}&rdquo;
                  </p>
                  <p
                    className="mt-3 text-xs font-bold"
                    style={{ color: palette.accent }}
                  >
                    — {wish.author}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ================= CONTACTS ================= */}
      {showContacts && groupedContacts.length > 0 && (
        <section id="contacts" className="px-4 py-14">
          <div className="mx-auto max-w-5xl">
            <div className="text-center">
              <p
                className="text-xs font-bold uppercase tracking-[0.24em]"
                style={{ color: palette.accent }}
              >
                Enquiries
              </p>
              <h2 className="mt-2 font-display text-3xl font-semibold">
                Questions About Outfits, Seating or Directions
              </h2>
            </div>

            <div className="mt-8 grid gap-5 md:grid-cols-2">
              {groupedContacts.map(([side, people]) => (
                <div
                  key={side}
                  className="rounded-3xl border bg-white p-6"
                  style={{ borderColor: palette.border }}
                >
                  <p
                    className="text-xs font-bold uppercase tracking-widest"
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
                            <p className="text-sm font-bold">{person.name}</p>
                            <p className="text-xs" style={{ color: palette.muted }}>
                              {person.role ? `${person.role} · ` : ""}
                              {person.phone}
                            </p>
                          </div>
                          <a
                            href={`https://wa.me/${cleanNum}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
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
      )}

      {/* ================= FOOTER ================= */}
      <footer
        className="border-t px-4 py-14 text-center"
        style={{ borderColor: palette.border }}
      >
        <p className="font-script text-4xl" style={{ color: palette.accent }}>
          {bundle.event.celebrantNames}
        </p>
        <p
          className="mt-2 text-xs font-bold uppercase tracking-widest"
          style={{ color: palette.muted }}
        >
          {bundle.event.hashtag} · {bundle.event.city} · {formattedDate}
        </p>
        <div
          className="mt-6 flex flex-wrap items-center justify-center gap-4 text-xs font-semibold"
          style={{ color: palette.muted }}
        >
          {isDemo ? (
            <button
              type="button"
              onClick={handleBackToPlatform}
              className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 hover:bg-black/5"
              style={{ borderColor: palette.border }}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Eventic Home
            </button>
          ) : (
            <Link href="/" className="hover:underline">
              Hosted on Eventic
            </Link>
          )}
        </div>
      </footer>

      {/* ================= MODAL 1: WISHLIST PLEDGE ================= */}
      {selectedGift && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-black/10 px-6 py-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: palette.muted }}>
                  Pledge Gift
                </p>
                <h3 className="font-display text-xl font-semibold">
                  {selectedGift.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedGift(null)}
                aria-label="Close gift pledge modal"
                className="rounded-full bg-black/5 p-2"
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
                    className="flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition hover:bg-black/[0.02]"
                    style={{ borderColor: palette.border }}
                  >
                    <Gift className="mt-0.5 h-5 w-5 shrink-0" style={{ color: palette.accent }} />
                    <div>
                      <p className="text-sm font-bold">Buy the item yourself</p>
                      <p className="mt-0.5 text-xs" style={{ color: palette.muted }}>
                        We mark it as pledged so no one else duplicates it.
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPledgeStep("cash")}
                    className="flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition hover:bg-black/[0.02]"
                    style={{ borderColor: palette.border }}
                  >
                    <Landmark className="mt-0.5 h-5 w-5 shrink-0" style={{ color: palette.accent }} />
                    <div>
                      <p className="text-sm font-bold">Send the cash value online</p>
                      <p className="mt-0.5 text-xs" style={{ color: palette.muted }}>
                        Pay securely by card, bank transfer, or USSD.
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
                    <label className="text-xs font-semibold" style={{ color: palette.muted }}>
                      Expected delivery date (optional)
                    </label>
                    <input
                      type="date"
                      value={pledgeDate}
                      onChange={(e) => setPledgeDate(e.target.value)}
                      className="mt-1 w-full rounded-xl border px-3.5 py-2 text-xs"
                      style={{ borderColor: palette.border }}
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs" style={{ color: palette.muted }}>
                    <input
                      type="checkbox"
                      checked={pledgeAnon}
                      onChange={(e) => setPledgeAnon(e.target.checked)}
                      style={{ accentColor: palette.accent }}
                    />
                    Keep my pledge anonymous publicly
                  </label>
                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setPledgeStep("choose")}
                      className="rounded-full border px-4 py-2.5 text-xs font-bold"
                      style={{ borderColor: palette.border }}
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={pledgeBusy}
                      className="flex-1 rounded-full py-2.5 text-xs font-bold"
                      style={{
                        backgroundColor: palette.accent,
                        color: palette.accentOnText,
                      }}
                    >
                      {pledgeBusy ? "Saving..." : "Confirm Pledge"}
                    </button>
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
                    <label className="text-xs font-semibold" style={{ color: palette.muted }}>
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
                      className="rounded-full border px-4 py-2.5 text-xs font-bold"
                      style={{ borderColor: palette.border }}
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      className="flex-1 rounded-full py-2.5 text-xs font-bold"
                      style={{
                        backgroundColor: palette.accent,
                        color: palette.accentOnText,
                      }}
                    >
                      Pay {formatNgn(Number(pledgeCashAmount) || 0)}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL 2: OFF-LIST CUSTOM GIFT ================= */}
      {customModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-black/10 px-6 py-4">
              <div>
                <p
                  className="text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: palette.accent }}
                >
                  Off-List Gift
                </p>
                <h3 className="font-display text-xl font-semibold">
                  Add Your Own Gift Item
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCustomModalOpen(false)}
                aria-label="Close custom gift modal"
                className="rounded-full bg-black/5 p-2"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitCustomGift} className="space-y-3.5 p-6">
              <p className="text-xs" style={{ color: palette.muted }}>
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
                      className="text-xs font-bold text-red-600 underline"
                    >
                      Remove photo
                    </button>
                  </div>
                ) : (
                  <label className="flex cursor-pointer flex-col items-center gap-1.5 text-xs font-semibold">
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
                  className="rounded-xl border px-3 py-2.5 text-xs"
                  style={{ borderColor: palette.border }}
                />
                <input
                  required
                  type="tel"
                  value={customGuestPhone}
                  onChange={(e) => setCustomGuestPhone(e.target.value)}
                  placeholder="Phone number *"
                  className="rounded-xl border px-3 py-2.5 text-xs"
                  style={{ borderColor: palette.border }}
                />
              </div>

              <input
                type="date"
                value={customDate}
                onChange={(e) => setCustomDate(e.target.value)}
                className="w-full rounded-xl border px-3.5 py-2 text-xs"
                style={{ borderColor: palette.border }}
              />

              <textarea
                rows={2}
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                placeholder="Note (e.g. dropping at reception table)"
                className="w-full rounded-xl border px-3.5 py-2 text-xs"
                style={{ borderColor: palette.border }}
              />

              <label className="flex items-center gap-2 text-xs" style={{ color: palette.muted }}>
                <input
                  type="checkbox"
                  checked={customAnon}
                  onChange={(e) => setCustomAnon(e.target.checked)}
                  style={{ accentColor: palette.accent }}
                />
                Show as Anonymous on the gift list
              </label>

              <button
                type="submit"
                disabled={customBusy || uploadingCustomPhoto}
                className="flex w-full items-center justify-center gap-2 rounded-full py-3 text-xs font-bold disabled:opacity-60"
                style={{
                  backgroundColor: palette.accent,
                  color: palette.accentOnText,
                }}
              >
                <Plus className="h-4 w-4" />
                {customBusy ? "Saving..." : "Add Gift to List"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL 3: OUTFIT BOOKING ================= */}
      {selectedOutfit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-black/10 px-6 py-4">
              <div>
                <p
                  className="text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: palette.accent }}
                >
                  {selectedOutfit.audienceTag}
                </p>
                <h3 className="font-display text-lg font-semibold">
                  {selectedOutfit.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOutfit(null)}
                aria-label="Close outfit booking modal"
                className="rounded-full bg-black/5 p-2"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleBookOutfitSubmit} className="space-y-3.5 p-6">
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="text-xs font-bold">Option / Size</label>
                  <select
                    value={outfitSize}
                    onChange={(e) => setOutfitSize(e.target.value)}
                    className="mt-1 w-full rounded-xl border px-3 py-2.5 text-xs font-semibold"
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
                  <label className="text-xs font-bold">Qty</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={outfitQty}
                    onChange={(e) =>
                      setOutfitQty(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="mt-1 w-full rounded-xl border px-3 py-2.5 text-xs font-bold"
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
                  className="rounded-xl border px-3 py-2.5 text-xs"
                  style={{ borderColor: palette.border }}
                />
                <input
                  required
                  type="email"
                  value={outfitGuestEmail}
                  onChange={(e) => setOutfitGuestEmail(e.target.value)}
                  placeholder="Email *"
                  className="rounded-xl border px-3 py-2.5 text-xs"
                  style={{ borderColor: palette.border }}
                />
              </div>

              <input
                value={outfitDeliveryNote}
                onChange={(e) => setOutfitDeliveryNote(e.target.value)}
                placeholder="Pickup location or delivery address"
                className="w-full rounded-xl border px-3.5 py-2.5 text-xs"
                style={{ borderColor: palette.border }}
              />

              <div
                className="flex items-center justify-between rounded-2xl p-3.5"
                style={{ backgroundColor: palette.bg }}
              >
                <span className="text-xs font-semibold">Total</span>
                <span
                  className="font-display text-xl font-bold"
                  style={{ color: palette.accent }}
                >
                  {formatNgn(selectedOutfit.priceNgn * outfitQty)}
                </span>
              </div>

              <button
                type="submit"
                disabled={outfitBusy}
                className="flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-xs font-bold disabled:opacity-60"
                style={{
                  backgroundColor: palette.accent,
                  color: palette.accentOnText,
                }}
              >
                <CreditCard className="h-4 w-4" />
                {outfitBusy
                  ? "Redirecting to checkout..."
                  : `Pay ${formatNgn(selectedOutfit.priceNgn * outfitQty)}`}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Optional Floating Audio Pill */}
      {bundle.event.audioUrl && (
        <>
          <audio ref={audioRef} src={bundle.event.audioUrl} loop preload="none" />
          <div
            className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full border bg-white/90 px-3 py-2 shadow-lg backdrop-blur-md"
            style={{ borderColor: palette.border }}
          >
            <button
              type="button"
              onClick={toggleAudioPlay}
              aria-label={audioPlaying ? "Pause music" : "Play music"}
              className="flex h-8 w-8 items-center justify-center rounded-full"
              style={{
                backgroundColor: palette.accent,
                color: palette.accentOnText,
              }}
            >
              {audioPlaying ? (
                <Pause className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
            </button>
            <span className="pr-1 text-xs font-bold">
              {audioPlaying ? "Playing" : "Music"}
            </span>
            <button
              type="button"
              onClick={toggleAudioMute}
              aria-label={audioMuted ? "Unmute music" : "Mute music"}
              className="flex h-7 w-7 items-center justify-center rounded-full border"
              style={{ borderColor: palette.border }}
            >
              {audioMuted ? (
                <VolumeX className="h-3.5 w-3.5" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </>
      )}

    </div>
  );
}
