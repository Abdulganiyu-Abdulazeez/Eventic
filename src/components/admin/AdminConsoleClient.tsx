"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Ban,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  Music,
  Plus,
  Save,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Tag,
  Trash2,
  Upload,
  UserCheck,
  Users,
} from "lucide-react";
import {
  formatNgn,
  type AdminAccountRecord,
  type AdminRoleLevel,
  type DiscountCodeRecord,
  type DiscountPlanTarget,
  type DiscountType,
  type EventType,
  type FullEventBundle,
  type HostAccount,
  type HostSignupStatus,
  type PlanTier,
  type PlatformSettings,
  type StoryMusicTrack,
} from "@/lib/types";
import { formatDiscountLabel, formatDiscountScope } from "@/lib/discounts";
import { deriveEventPalette } from "@/lib/theme-engine";
import { createClient as createBrowserSupabase, isSupabaseConfigured } from "@/lib/supabase/client";
import { LogoutButton } from "@/components/LogoutButton";
import { MUSIC_CATEGORIES as LIBRARY_MUSIC_CATEGORIES } from "@/lib/music";

type AdminTab = "hosts" | "events" | "discounts" | "music" | "admins" | "settings";

const MUSIC_CATEGORIES = LIBRARY_MUSIC_CATEGORIES;

export function AdminConsoleClient({
  initialEvents,
  initialHosts,
  initialSettings,
  initialDiscountCodes = [],
  initialAdmins = [],
  initialStoryMusic = [],
  initialTab = "hosts",
}: {
  initialEvents: FullEventBundle[];
  initialHosts: HostAccount[];
  initialSettings: PlatformSettings;
  initialDiscountCodes?: DiscountCodeRecord[];
  initialAdmins?: AdminAccountRecord[];
  initialStoryMusic?: StoryMusicTrack[];
  initialTab?: AdminTab;
}) {
  const [tab, setTab] = useState<AdminTab>(initialTab);
  const [events, setEvents] = useState<FullEventBundle[]>(initialEvents);
  const [hosts, setHosts] = useState<HostAccount[]>(initialHosts);
  const [settings, setSettings] = useState<PlatformSettings>(initialSettings);
  const [discountCodes, setDiscountCodes] =
    useState<DiscountCodeRecord[]>(initialDiscountCodes);
  const [admins, setAdmins] = useState<AdminAccountRecord[]>(initialAdmins);
  const [storyMusic, setStoryMusic] = useState<StoryMusicTrack[]>(initialStoryMusic);

  // Story Music upload form state
  const [musicTitle, setMusicTitle] = useState("");
  const [musicArtist, setMusicArtist] = useState("");
  const [musicCategory, setMusicCategory] = useState<string>(LIBRARY_MUSIC_CATEGORIES[0]);
  const [musicPopularity, setMusicPopularity] = useState("");
  const [musicMoodTags, setMusicMoodTags] = useState("");
  const [musicDuration, setMusicDuration] = useState("");
  const [musicAudioUrl, setMusicAudioUrl] = useState("");
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [musicSearch, setMusicSearch] = useState("");
  const [musicFormError, setMusicFormError] = useState<string | null>(null);

  // Add new admin form state
  const [adminFullName, setAdminFullName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [adminRoleLevel, setAdminRoleLevel] = useState<AdminRoleLevel>("admin");
  const [adminFormError, setAdminFormError] = useState<string | null>(null);

  // Discount creation form state
  const [discCode, setDiscCode] = useState("");
  const [discDesc, setDiscDesc] = useState("");
  const [discType, setDiscType] = useState<DiscountType>("percentage");
  const [discValue, setDiscValue] = useState("20");
  const [discAllPlans, setDiscAllPlans] = useState(true);
  const [discPlans, setDiscPlans] = useState<PlanTier[]>(["royal"]);
  const [discMaxUses, setDiscMaxUses] = useState("");
  const [discExpiresAt, setDiscExpiresAt] = useState("");
  const [discError, setDiscError] = useState<string | null>(null);
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);

  const [hostFilter, setHostFilter] = useState<"all" | HostSignupStatus>("all");
  const [hostSearch, setHostSearch] = useState("");
  const [showAddHost, setShowAddHost] = useState(false);

  // Add host form
  const [newHostName, setNewHostName] = useState("");
  const [newHostEmail, setNewHostEmail] = useState("");
  const [newHostPhone, setNewHostPhone] = useState("");
  const [newHostCity, setNewHostCity] = useState("Lagos");
  const [newHostType, setNewHostType] = useState<EventType>("wedding");
  const [newHostPlan, setNewHostPlan] = useState<PlanTier>("royal");
  const [newHostNotes, setNewHostNotes] = useState("");

  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  async function refreshAll() {
    const res = await fetch("/api/admin/overview");
    if (res.ok) {
      const data = await res.json();
      setEvents(data.events);
      setHosts(data.hosts);
      setSettings(data.settings);
      if (Array.isArray(data.discountCodes)) {
        setDiscountCodes(data.discountCodes);
      }
      if (Array.isArray(data.admins)) {
        setAdmins(data.admins);
      }
      if (Array.isArray(data.storyMusic)) {
        setStoryMusic(data.storyMusic);
      }
    }
  }

  async function handleAdminAudioFileUpload(file: File) {
    setMusicFormError(null);
    if (file.size > 20 * 1024 * 1024) {
      setMusicFormError("Audio file must be under 20MB.");
      return;
    }
    setUploadingAudio(true);
    try {
      // Auto-fill title from filename if blank
      if (!musicTitle.trim()) {
        setMusicTitle(
          file.name
            .replace(/\.[^.]+$/, "")
            .replace(/[-_]+/g, " ")
            .trim()
        );
      }

      // Direct browser upload to Supabase Storage avoids Vercel's 4.5MB API body cap for full MP3s
      if (isSupabaseConfigured()) {
        const sb = createBrowserSupabase();
        if (sb) {
          const ext = file.name.includes(".")
            ? `.${file.name.split(".").pop()?.toLowerCase()}`
            : ".mp3";
          const safePath = `music/track-${Date.now()}-${Math.random()
            .toString(36)
            .slice(2, 8)}${ext}`;
          const { error: upErr } = await sb.storage
            .from("event-uploads")
            .upload(safePath, file, {
              contentType: file.type || "audio/mpeg",
              upsert: true,
            });
          if (!upErr) {
            const { data } = sb.storage.from("event-uploads").getPublicUrl(safePath);
            setMusicAudioUrl(data.publicUrl);
            notify("Audio file uploaded to storage.");
            return;
          }
        }
      }

      // Fallback via /api/uploads (local dev mode or smaller files)
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/uploads", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Audio upload failed.");
      setMusicAudioUrl(data.url);
      notify("Audio file uploaded.");
    } catch (err) {
      setMusicFormError(
        err instanceof Error ? err.message : "Could not upload audio file."
      );
    } finally {
      setUploadingAudio(false);
    }
  }

  async function handleCreateMusicTrack(e: React.FormEvent) {
    e.preventDefault();
    setMusicFormError(null);
    if (!musicTitle.trim()) {
      setMusicFormError("Enter a song title.");
      return;
    }
    if (!musicAudioUrl.trim()) {
      setMusicFormError("Upload an MP3/audio file or paste a direct audio URL first.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/admin/music", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: musicTitle.trim(),
          artist: musicArtist.trim(),
          category: musicCategory,
          moodTags: musicMoodTags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
          durationLabel: musicDuration.trim() || null,
          popularityRank: musicPopularity.trim() ? Number(musicPopularity) : null,
          audioUrl: musicAudioUrl.trim(),
          isActive: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMusicFormError(data.error || "Could not save song.");
        return;
      }
      setMusicTitle("");
      setMusicArtist("");
      setMusicMoodTags("");
      setMusicDuration("");
      setMusicPopularity("");
      setMusicAudioUrl("");
      await refreshAll();
      notify(`Added "${data.track.title}" to the Story Music Library.`);
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleMusicActive(track: StoryMusicTrack) {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/music", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: track.id, isActive: !track.isActive }),
      });
      if (res.ok) {
        await refreshAll();
        notify(
          track.isActive
            ? `Hidden "${track.title}" from hosts.`
            : `Published "${track.title}" to hosts.`
        );
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteMusicTrack(track: StoryMusicTrack) {
    setBusy(true);
    try {
      const res = await fetch(
        `/api/admin/music?id=${encodeURIComponent(track.id)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        await refreshAll();
        notify(`Deleted "${track.title}" from library.`);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleAddAdmin(e: React.FormEvent) {
    e.preventDefault();
    setAdminFormError(null);
    if (!adminEmail.trim() || !adminEmail.includes("@")) {
      setAdminFormError("Enter a valid admin email address.");
      return;
    }
    if (adminPassword && adminPassword.length < 6) {
      setAdminFormError("Password must be at least 6 characters.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/admin/admins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: adminFullName.trim() || adminEmail.split("@")[0],
          email: adminEmail.trim().toLowerCase(),
          password: adminPassword || undefined,
          roleLevel: adminRoleLevel,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAdminFormError(data.error || "Could not add admin.");
        return;
      }
      setAdminFullName("");
      setAdminEmail("");
      setAdminPassword("");
      setAdminRoleLevel("admin");
      await refreshAll();
      notify(`Admin access granted to ${data.admin.email}.`);
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleAdminStatus(item: AdminAccountRecord) {
    setBusy(true);
    try {
      const nextStatus = item.status === "active" ? "revoked" : "active";
      const res = await fetch("/api/admin/admins", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Could not update admin status.");
        return;
      }
      await refreshAll();
      notify(
        nextStatus === "revoked"
          ? `Revoked admin access for ${item.email}.`
          : `Reactivated admin access for ${item.email}.`
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveAdmin(item: AdminAccountRecord) {
    setBusy(true);
    try {
      const res = await fetch(
        `/api/admin/admins?id=${encodeURIComponent(item.id)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Could not remove admin.");
        return;
      }
      await refreshAll();
      notify(`Removed ${item.email} from admins.`);
    } finally {
      setBusy(false);
    }
  }

  function toggleSpecificPlan(plan: PlanTier) {
    setDiscPlans((prev) =>
      prev.includes(plan)
        ? prev.length > 1
          ? prev.filter((p) => p !== plan)
          : prev
        : [...prev, plan]
    );
  }

  async function handleCreateDiscount(e: React.FormEvent) {
    e.preventDefault();
    setDiscError(null);
    const val = Number(discValue);
    if (!discCode.trim()) {
      setDiscError("Enter a promo code (e.g. LAUNCH50 or VIPFREE).");
      return;
    }
    if (!Number.isFinite(val) || val <= 0) {
      setDiscError("Enter a valid discount value greater than 0.");
      return;
    }
    if (discType === "percentage" && val > 100) {
      setDiscError("Percentage discount cannot exceed 100%.");
      return;
    }

    setBusy(true);
    try {
      const applicablePlans: DiscountPlanTarget[] = discAllPlans
        ? ["all"]
        : discPlans.length > 0
        ? discPlans
        : ["all"];

      const res = await fetch("/api/admin/discounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: discCode.trim().toUpperCase(),
          description: discDesc.trim(),
          discountType: discType,
          discountValue: val,
          applicablePlans,
          maxUses: discMaxUses.trim() ? Number(discMaxUses) : null,
          expiresAt: discExpiresAt.trim() ? new Date(discExpiresAt).toISOString() : null,
          isActive: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDiscError(data.error || "Could not create discount code.");
        return;
      }
      setDiscCode("");
      setDiscDesc("");
      setDiscMaxUses("");
      setDiscExpiresAt("");
      await refreshAll();
      notify(`Discount code ${data.discountCode.code} created.`);
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleDiscountActive(item: DiscountCodeRecord) {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/discounts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, isActive: !item.isActive }),
      });
      if (res.ok) {
        await refreshAll();
        notify(
          item.isActive
            ? `Paused discount code ${item.code}.`
            : `Activated discount code ${item.code}.`
        );
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteDiscount(item: DiscountCodeRecord) {
    setBusy(true);
    try {
      const res = await fetch(
        `/api/admin/discounts?id=${encodeURIComponent(item.id)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        await refreshAll();
        notify(`Deleted discount code ${item.code}.`);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleHostStatus(hostId: string, status: HostSignupStatus) {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/hosts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hostId, status }),
      });
      if (res.ok) {
        await refreshAll();
        notify(`Host marked as ${status}.`);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteHost(hostId: string) {
    const res = await fetch(
      `/api/admin/hosts?hostId=${encodeURIComponent(hostId)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      await refreshAll();
      notify("Host record removed.");
    }
  }

  async function handleAddHost(e: React.FormEvent) {
    e.preventDefault();
    if (!newHostName.trim() || !newHostEmail.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/hosts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: newHostName,
          email: newHostEmail,
          phone: newHostPhone,
          city: newHostCity,
          plannedEventType: newHostType,
          planTier: newHostPlan,
          status: "approved",
          notes: newHostNotes,
        }),
      });
      if (res.ok) {
        setNewHostName("");
        setNewHostEmail("");
        setNewHostPhone("");
        setNewHostNotes("");
        setShowAddHost(false);
        await refreshAll();
        notify("Host added and approved.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleEventPublish(slug: string, isPublished: boolean) {
    const res = await fetch("/api/admin/events", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug, isPublished }),
    });
    if (res.ok) {
      await refreshAll();
      notify(isPublished ? "Event published." : "Event paused.");
    }
  }

  async function handleDeleteEvent(slug: string) {
    const res = await fetch(
      `/api/admin/events?slug=${encodeURIComponent(slug)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      await refreshAll();
      notify("Event deleted.");
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        const data = await res.json();
        setSettings(data.settings);
        notify("Platform settings saved.");
      }
    } finally {
      setBusy(false);
    }
  }

  // Platform KPIs
  const pendingHostsCount = hosts.filter((h) => h.status === "pending").length;
  const approvedHostsCount = hosts.filter((h) => h.status === "approved").length;
  const planRevenueNgn = events.reduce((sum, b) => {
    if (b.event.planTier === "grand") return sum + settings.grandPriceNgn;
    if (b.event.planTier === "royal") return sum + settings.royalPriceNgn;
    return sum + settings.celebrationPriceNgn;
  }, 0);
  const guestVolumeNgn = events.reduce((sum, b) => {
    const cash = b.cashGifts
      .filter((c) => c.paymentStatus === "paid")
      .reduce((s, c) => s + c.amountNgn, 0);
    const outfits = b.outfitOrders.reduce((s, o) => s + o.totalAmountNgn, 0);
    return sum + cash + outfits;
  }, 0);

  const filteredHosts = hosts.filter((h) => {
    if (hostFilter !== "all" && h.status !== hostFilter) return false;
    const q = hostSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      h.fullName.toLowerCase().includes(q) ||
      h.email.toLowerCase().includes(q) ||
      h.city.toLowerCase().includes(q) ||
      h.phone.toLowerCase().includes(q)
    );
  });

  const previewPalette = deriveEventPalette(
    settings.defaultPrimaryColor,
    settings.defaultSecondaryColor
  );

  return (
    <div className="min-h-screen bg-[#F4F3F0] text-[#171412]">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-full bg-[#171412] px-5 py-3 text-xs font-semibold text-white shadow-xl">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          {toast}
        </div>
      )}

      {/* Top Admin Bar */}
      <header className="sticky top-0 z-30 border-b border-black/10 bg-[#171412] text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-sm font-bold text-[#171412]">
              <Shield className="h-4 w-4" />
            </span>
            <div>
              <p className="font-display text-lg font-semibold leading-none">
                {settings.platformName} Admin
              </p>
              <p className="mt-1 text-[11px] text-white/60">
                Host signups, live events, pricing, and platform controls
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-semibold">
            <Link
              href="/"
              className="rounded-full border border-white/20 px-4 py-2 text-white/85 transition hover:bg-white/10"
            >
              View Site
            </Link>
            <LogoutButton
              redirectTo="/admin/login"
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#171412] transition hover:bg-white/90"
            />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8">
        {/* Executive KPI Row */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-black/10 bg-white p-5">
            <p className="text-xs font-medium text-neutral-500">Pending Signups</p>
            <p className="mt-2 font-display text-3xl font-semibold">
              {pendingHostsCount}
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              {approvedHostsCount} approved hosts total
            </p>
          </div>

          <div className="rounded-2xl border border-black/10 bg-white p-5">
            <p className="text-xs font-medium text-neutral-500">Hosted Events</p>
            <p className="mt-2 font-display text-3xl font-semibold">
              {events.length}
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              {events.filter((e) => e.event.isPublished).length} currently live
            </p>
          </div>

          <div className="rounded-2xl border border-black/10 bg-white p-5">
            <p className="text-xs font-medium text-neutral-500">Plan Revenue</p>
            <p className="mt-2 font-display text-3xl font-semibold">
              {formatNgn(planRevenueNgn)}
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              One-time event packages
            </p>
          </div>

          <div className="rounded-2xl border border-black/10 bg-white p-5">
            <p className="text-xs font-medium text-neutral-500">
              Guest Payment Volume
            </p>
            <p className="mt-2 font-display text-3xl font-semibold">
              {formatNgn(guestVolumeNgn)}
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              Fee rate: {settings.paystackFeePercent}%
            </p>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-b border-black/10 pb-3">
          <div className="flex flex-wrap gap-2">
            {[
              { id: "hosts", label: "Host Signups", icon: Users, count: hosts.length },
              { id: "events", label: "Hosted Events", icon: Calendar, count: events.length },
              { id: "discounts", label: "Discount Codes", icon: Tag, count: discountCodes.length },
              { id: "music", label: "Story Music", icon: Music, count: storyMusic.length },
              { id: "admins", label: "Manage Admins", icon: ShieldCheck, count: admins.length },
              { id: "settings", label: "General Settings", icon: Settings },
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id as AdminTab)}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition ${
                    active
                      ? "bg-[#171412] text-white"
                      : "bg-white text-neutral-700 hover:bg-neutral-200/70"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                  {typeof item.count === "number" && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                        active ? "bg-white/20 text-white" : "bg-black/5 text-neutral-700"
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {tab === "hosts" && (
            <button
              type="button"
              onClick={() => setShowAddHost((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#171412] px-4 py-2 text-xs font-bold text-white hover:bg-neutral-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Host Manually
            </button>
          )}
        </div>

        {/* ================= TAB 1: HOST SIGNUPS ================= */}
        {tab === "hosts" && (
          <div className="mt-6 space-y-5">
            {showAddHost && (
              <form
                onSubmit={handleAddHost}
                className="rounded-2xl border border-black/10 bg-white p-6"
              >
                <h2 className="font-display text-xl font-semibold">
                  Onboard Event Host
                </h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <input
                    required
                    value={newHostName}
                    onChange={(e) => setNewHostName(e.target.value)}
                    placeholder="Host full name *"
                    className="rounded-xl border border-black/15 px-3.5 py-2.5 text-sm"
                  />
                  <input
                    required
                    type="email"
                    value={newHostEmail}
                    onChange={(e) => setNewHostEmail(e.target.value)}
                    placeholder="Email address *"
                    className="rounded-xl border border-black/15 px-3.5 py-2.5 text-sm"
                  />
                  <input
                    value={newHostPhone}
                    onChange={(e) => setNewHostPhone(e.target.value)}
                    placeholder="Phone / WhatsApp"
                    className="rounded-xl border border-black/15 px-3.5 py-2.5 text-sm"
                  />
                  <input
                    value={newHostCity}
                    onChange={(e) => setNewHostCity(e.target.value)}
                    placeholder="City"
                    className="rounded-xl border border-black/15 px-3.5 py-2.5 text-sm"
                  />
                  <select
                    value={newHostType}
                    onChange={(e) => setNewHostType(e.target.value as EventType)}
                    className="rounded-xl border border-black/15 px-3.5 py-2.5 text-sm"
                  >
                    <option value="wedding">Wedding</option>
                    <option value="birthday">Birthday</option>
                    <option value="graduation">Graduation</option>
                    <option value="anniversary">Anniversary</option>
                    <option value="naming">Naming</option>
                    <option value="other">Other</option>
                  </select>
                  <select
                    value={newHostPlan}
                    onChange={(e) => setNewHostPlan(e.target.value as PlanTier)}
                    className="rounded-xl border border-black/15 px-3.5 py-2.5 text-sm"
                  >
                    <option value="celebration">Basic Plan (₦20k)</option>
                    <option value="royal">Popular Plan (₦30k)</option>
                    <option value="grand">Grand Plan (₦50k)</option>
                  </select>
                  <input
                    value={newHostNotes}
                    onChange={(e) => setNewHostNotes(e.target.value)}
                    placeholder="Internal note (event date, domain request...)"
                    className="rounded-xl border border-black/15 px-3.5 py-2.5 text-sm sm:col-span-2"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-full bg-[#171412] px-5 py-2.5 text-xs font-bold text-white hover:bg-neutral-800"
                  >
                    Save &amp; Approve Host
                  </button>
                </div>
              </form>
            )}

            <div className="rounded-2xl border border-black/10 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {(["all", "pending", "approved", "suspended"] as const).map(
                    (status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setHostFilter(status)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-bold capitalize transition ${
                          hostFilter === status
                            ? "bg-[#171412] text-white"
                            : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
                        }`}
                      >
                        {status}
                      </button>
                    )
                  )}
                </div>

                <input
                  value={hostSearch}
                  onChange={(e) => setHostSearch(e.target.value)}
                  placeholder="Search host name, email, city..."
                  className="rounded-full border border-black/15 px-4 py-1.5 text-xs outline-none focus:border-black"
                />
              </div>

              <div className="mt-5 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-black/10 text-[11px] uppercase tracking-wider text-neutral-500">
                    <tr>
                      <th className="pb-3 pr-4">Host</th>
                      <th className="pb-3 pr-4">Event / Plan</th>
                      <th className="pb-3 pr-4">City</th>
                      <th className="pb-3 pr-4">Status</th>
                      <th className="pb-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/10">
                    {filteredHosts.map((host) => (
                      <tr key={host.id}>
                        <td className="py-4 pr-4">
                          <p className="font-semibold text-[#171412]">{host.fullName}</p>
                          <p className="text-xs text-neutral-500">
                            {host.email} · {host.phone}
                          </p>
                          {host.notes && (
                            <p className="mt-1 text-xs text-neutral-600">{host.notes}</p>
                          )}
                        </td>
                        <td className="py-4 pr-4 text-xs">
                          <span className="font-semibold capitalize">
                            {host.plannedEventType}
                          </span>
                          <span className="mx-1.5 text-neutral-300">/</span>
                          <span className="uppercase text-neutral-600">
                            {host.planTier}
                          </span>
                        </td>
                        <td className="py-4 pr-4 text-xs text-neutral-600">
                          {host.city}
                        </td>
                        <td className="py-4 pr-4">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${
                              host.status === "approved"
                                ? "bg-emerald-100 text-emerald-800"
                                : host.status === "pending"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-red-100 text-red-700"
                            }`}
                          >
                            {host.status}
                          </span>
                        </td>
                        <td className="py-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {host.status !== "approved" && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleHostStatus(host.id, "approved")}
                                className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-800"
                              >
                                <UserCheck className="h-3 w-3" />
                                Approve
                              </button>
                            )}
                            {host.status !== "suspended" && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleHostStatus(host.id, "suspended")}
                                className="inline-flex items-center gap-1 rounded-full border border-black/15 px-3 py-1.5 text-[11px] font-bold text-neutral-700 hover:bg-neutral-100"
                              >
                                <Ban className="h-3 w-3" />
                                Suspend
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteHost(host.id)}
                              className="rounded-full p-1.5 text-red-600 hover:bg-red-50"
                              aria-label={`Delete ${host.fullName}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {filteredHosts.length === 0 && (
                  <p className="py-8 text-center text-sm text-neutral-500">
                    No host accounts match your filter.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 2: HOSTED EVENTS ================= */}
        {tab === "events" && (
          <div className="mt-6 rounded-2xl border border-black/10 bg-white p-6">
            <h2 className="font-display text-xl font-semibold">
              All Hosted Events ({events.length})
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-black/10 text-[11px] uppercase tracking-wider text-neutral-500">
                  <tr>
                    <th className="pb-3 pr-4">Event</th>
                    <th className="pb-3 pr-4">Colours</th>
                    <th className="pb-3 pr-4">Plan &amp; Seats</th>
                    <th className="pb-3 pr-4">Volume</th>
                    <th className="pb-3 pr-4">Status</th>
                    <th className="pb-3 text-right">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/10">
                  {events.map((b) => {
                    const seats = b.rsvps.reduce((s, r) => s + r.guestsCount, 0);
                    const cash = b.cashGifts.reduce((s, c) => s + c.amountNgn, 0);
                    const outfits = b.outfitOrders.reduce(
                      (s, o) => s + o.totalAmountNgn,
                      0
                    );
                    return (
                      <tr key={b.event.id}>
                        <td className="py-4 pr-4">
                          <p className="font-semibold">{b.event.title}</p>
                          <p className="text-xs text-neutral-500">
                            {b.event.eventType} · /e/{b.event.slug} · {b.event.city}
                          </p>
                        </td>
                        <td className="py-4 pr-4">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="h-5 w-5 rounded-full border border-black/15"
                              style={{ backgroundColor: b.event.primaryColor }}
                              title={b.event.primaryColor}
                            />
                            <span
                              className="h-5 w-5 rounded-full border border-black/15"
                              style={{ backgroundColor: b.event.secondaryColor }}
                              title={b.event.secondaryColor}
                            />
                          </div>
                        </td>
                        <td className="py-4 pr-4 text-xs">
                          <span className="font-bold uppercase">{b.event.planTier}</span>
                          <p className="text-neutral-500">
                            {seats} / {b.event.guestCapacity} seats
                          </p>
                        </td>
                        <td className="py-4 pr-4 text-xs font-semibold">
                          {formatNgn(cash + outfits)}
                        </td>
                        <td className="py-4 pr-4">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              b.event.isPublished
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {b.event.isPublished ? "Live" : "Paused"}
                          </span>
                        </td>
                        <td className="py-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Link
                              href={`/e/${b.event.slug}`}
                              target="_blank"
                              className="inline-flex items-center gap-1 rounded-full border border-black/15 px-3 py-1.5 text-[11px] font-bold hover:bg-neutral-100"
                            >
                              Site
                              <ExternalLink className="h-3 w-3" />
                            </Link>
                            <Link
                              href={`/dashboard/${b.event.slug}`}
                              className="rounded-full border border-black/15 px-3 py-1.5 text-[11px] font-bold hover:bg-neutral-100"
                            >
                              Dashboard
                            </Link>
                            <button
                              type="button"
                              onClick={() =>
                                handleToggleEventPublish(
                                  b.event.slug,
                                  !b.event.isPublished
                                )
                              }
                              className="rounded-full bg-[#171412] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-neutral-800"
                            >
                              {b.event.isPublished ? "Pause" : "Publish"}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteEvent(b.event.slug)}
                              className="rounded-full p-1.5 text-red-600 hover:bg-red-50"
                              aria-label={`Delete ${b.event.title}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ================= TAB 3: DISCOUNT CODES ================= */}
        {tab === "discounts" && (
          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            {/* Create Discount Code Form */}
            <form
              onSubmit={handleCreateDiscount}
              className="space-y-4 rounded-3xl border border-black/10 bg-white p-6 lg:col-span-5"
            >
              <div>
                <h2 className="font-display text-2xl font-semibold">
                  Create Discount Code
                </h2>
                <p className="mt-1 text-xs text-neutral-500">
                  Set percentage (up to 100% free) or fixed Naira off for all plans or
                  specific tiers. 100% discounts skip Paystack automatically.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold">Promo Code *</label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    required
                    value={discCode}
                    onChange={(e) =>
                      setDiscCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))
                    }
                    placeholder="LAUNCH50 or VIP100"
                    className="flex-1 rounded-xl border border-black/15 px-3.5 py-2.5 font-mono text-sm font-bold uppercase outline-none focus:border-[#171412]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDiscCode(
                        `EVT${Math.random().toString(36).slice(2, 7).toUpperCase()}`
                      )
                    }
                    className="rounded-xl border border-black/15 px-3 py-2 text-xs font-bold hover:bg-neutral-100"
                  >
                    Generate
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold">
                  Internal Description (optional)
                </label>
                <input
                  value={discDesc}
                  onChange={(e) => setDiscDesc(e.target.value)}
                  placeholder="Early bird launch or VIP free invite"
                  className="mt-1.5 w-full rounded-xl border border-black/15 px-3.5 py-2.5 text-sm outline-none focus:border-[#171412]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold">Discount Type</label>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                    {(
                      [
                        ["percentage", "% Off"],
                        ["fixed", "₦ Fixed"],
                      ] as [DiscountType, string][]
                    ).map(([t, label]) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          setDiscType(t);
                          setDiscValue(t === "percentage" ? "20" : "5000");
                        }}
                        className={`rounded-xl border py-2 text-xs font-bold transition ${
                          discType === t
                            ? "border-[#171412] bg-[#171412] text-white"
                            : "border-black/15 text-neutral-700 hover:bg-neutral-50"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold">
                    {discType === "percentage" ? "Percentage (1–100%)" : "Amount Off (₦)"}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={discType === "percentage" ? 100 : 1000000}
                    value={discValue}
                    onChange={(e) => setDiscValue(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-black/15 px-3.5 py-2 text-sm font-bold outline-none focus:border-[#171412]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold">Applies To Plans</label>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setDiscAllPlans(true)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                      discAllPlans
                        ? "bg-[#171412] text-white"
                        : "border border-black/15 bg-white text-neutral-700"
                    }`}
                  >
                    All Plans
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiscAllPlans(false)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                      !discAllPlans
                        ? "bg-[#171412] text-white"
                        : "border border-black/15 bg-white text-neutral-700"
                    }`}
                  >
                    Specific Plan(s)
                  </button>
                </div>

                {!discAllPlans && (
                  <div className="mt-2.5 grid grid-cols-3 gap-2">
                    {(
                      [
                        ["celebration", `Basic (${formatNgn(settings.celebrationPriceNgn)})`],
                        ["royal", `Popular (${formatNgn(settings.royalPriceNgn)})`],
                        ["grand", `Grand (${formatNgn(settings.grandPriceNgn)})`],
                      ] as [PlanTier, string][]
                    ).map(([tier, label]) => {
                      const selected = discPlans.includes(tier);
                      return (
                        <button
                          key={tier}
                          type="button"
                          onClick={() => toggleSpecificPlan(tier)}
                          className={`rounded-xl border px-2.5 py-2 text-[11px] font-bold transition ${
                            selected
                              ? "border-[#AF390A] bg-[#AF390A]/10 text-[#AF390A]"
                              : "border-black/15 text-neutral-600"
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold">
                    Max Uses (optional)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={discMaxUses}
                    onChange={(e) => setDiscMaxUses(e.target.value)}
                    placeholder="Unlimited"
                    className="mt-1.5 w-full rounded-xl border border-black/15 px-3.5 py-2 text-sm outline-none focus:border-[#171412]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold">
                    Expiry Date (optional)
                  </label>
                  <input
                    type="date"
                    value={discExpiresAt}
                    onChange={(e) => setDiscExpiresAt(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-black/15 px-3.5 py-2 text-sm outline-none focus:border-[#171412]"
                  />
                </div>
              </div>

              {discError && (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                  {discError}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#171412] px-5 py-3 text-xs font-bold text-white transition hover:bg-neutral-800 disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                {busy ? "Saving..." : "Save Discount Code"}
              </button>
            </form>

            {/* Active & Past Discount Codes List */}
            <div className="rounded-3xl border border-black/10 bg-white p-6 lg:col-span-7">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-2xl font-semibold">
                    Saved Discount Codes ({discountCodes.length})
                  </h2>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    Stored in Supabase and validated live on the Host Setup checkout modal.
                  </p>
                </div>
              </div>

              {discountCodes.length === 0 ? (
                <div className="mt-6 rounded-2xl border border-dashed border-black/15 p-8 text-center text-sm text-neutral-500">
                  No discount codes yet. Create a percentage (e.g. 50% or 100% free) or fixed
                  Naira code on the left.
                </div>
              ) : (
                <div className="mt-5 space-y-3">
                  {discountCodes.map((dc) => {
                    const expired =
                      dc.expiresAt && new Date(dc.expiresAt).getTime() < Date.now();
                    const maxedOut =
                      typeof dc.maxUses === "number" &&
                      dc.maxUses > 0 &&
                      dc.timesUsed >= dc.maxUses;
                    const is100Free =
                      dc.discountType === "percentage" && dc.discountValue >= 100;

                    return (
                      <div
                        key={dc.id}
                        className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-black/10 bg-[#FAF9F7] p-4"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-lg bg-[#171412] px-2.5 py-1 font-mono text-xs font-bold text-white">
                              {dc.code}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(dc.code);
                                setCopiedCodeId(dc.id);
                                setTimeout(() => setCopiedCodeId(null), 1800);
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-600 hover:text-black"
                            >
                              {copiedCodeId === dc.id ? (
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                              {copiedCodeId === dc.id ? "Copied" : "Copy"}
                            </button>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                is100Free
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-amber-100 text-amber-900"
                              }`}
                            >
                              {formatDiscountLabel(dc)}
                              {is100Free ? " · Skips Paystack" : ""}
                            </span>
                            <span className="rounded-full bg-black/5 px-2.5 py-0.5 text-[11px] font-semibold text-neutral-700">
                              {formatDiscountScope(dc.applicablePlans)}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                !dc.isActive
                                  ? "bg-neutral-200 text-neutral-700"
                                  : expired || maxedOut
                                  ? "bg-red-100 text-red-700"
                                  : "bg-emerald-100 text-emerald-800"
                              }`}
                            >
                              {!dc.isActive
                                ? "Paused"
                                : expired
                                ? "Expired"
                                : maxedOut
                                ? "Limit Hit"
                                : "Active"}
                            </span>
                          </div>

                          <p className="mt-1.5 text-xs text-neutral-600">
                            {dc.description || "No description"} · Used{" "}
                            <strong>
                              {dc.timesUsed}
                              {dc.maxUses ? ` / ${dc.maxUses}` : " (unlimited)"}
                            </strong>
                            {dc.expiresAt
                              ? ` · Expires ${new Date(dc.expiresAt).toLocaleDateString()}`
                              : ""}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleToggleDiscountActive(dc)}
                            className="rounded-full border border-black/15 bg-white px-3.5 py-1.5 text-xs font-bold hover:bg-neutral-100"
                          >
                            {dc.isActive ? "Pause" : "Activate"}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDeleteDiscount(dc)}
                            className="rounded-full border border-red-200 bg-red-50 p-2 text-red-700 hover:bg-red-100"
                            aria-label={`Delete ${dc.code}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 4: STORY MUSIC LIBRARY ================= */}
        {tab === "music" && (
          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            {/* Upload / Add Song Form */}
            <form
              onSubmit={handleCreateMusicTrack}
              className="space-y-4 rounded-3xl border border-black/10 bg-white p-6 lg:col-span-5"
            >
              <div>
                <h2 className="font-display text-2xl font-semibold">
                  Upload Popular Song
                </h2>
                <p className="mt-1 text-xs text-neutral-500">
                  Upload curated wedding, birthday, gospel, or Afrobeats tracks so hosts
                  can search, preview, and attach them in one click from their dashboard.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold">
                  Audio File (.mp3, .m4a, .wav, .ogg — up to 20MB) *
                </label>
                <div className="mt-1.5 flex items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-black/25 bg-[#FAF9F7] px-4 py-2.5 text-xs font-bold text-[#171412] transition hover:bg-neutral-100">
                    <Upload className="h-4 w-4" />
                    {uploadingAudio ? "Uploading audio..." : "Choose Audio File"}
                    <input
                      type="file"
                      accept="audio/*,.mp3,.m4a,.wav,.ogg"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleAdminAudioFileUpload(f);
                      }}
                    />
                  </label>
                  {musicAudioUrl && (
                    <span className="truncate text-[11px] font-semibold text-emerald-700">
                      Audio ready ✓
                    </span>
                  )}
                </div>
                <input
                  value={musicAudioUrl}
                  onChange={(e) => setMusicAudioUrl(e.target.value)}
                  placeholder="Or paste direct .mp3 URL"
                  className="mt-2 w-full rounded-xl border border-black/15 px-3.5 py-2 font-mono text-xs outline-none focus:border-[#171412]"
                />
                {musicAudioUrl && (
                  <audio controls src={musicAudioUrl} className="mt-2 h-9 w-full" />
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold">Song Title *</label>
                  <input
                    required
                    value={musicTitle}
                    onChange={(e) => setMusicTitle(e.target.value)}
                    placeholder="Perfect (Acoustic)"
                    className="mt-1.5 w-full rounded-xl border border-black/15 px-3.5 py-2.5 text-sm outline-none focus:border-[#171412]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold">Artist</label>
                  <input
                    value={musicArtist}
                    onChange={(e) => setMusicArtist(e.target.value)}
                    placeholder="Artist name"
                    className="mt-1.5 w-full rounded-xl border border-black/15 px-3.5 py-2.5 text-sm outline-none focus:border-[#171412]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold">Category</label>
                  <select
                    value={musicCategory}
                    onChange={(e) => setMusicCategory(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-black/15 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#171412]"
                  >
                    {MUSIC_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold">
                    Duration (optional)
                  </label>
                  <input
                    value={musicDuration}
                    onChange={(e) => setMusicDuration(e.target.value)}
                    placeholder="3:45"
                    className="mt-1.5 w-full rounded-xl border border-black/15 px-3.5 py-2.5 text-sm outline-none focus:border-[#171412]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold">
                  Popularity rank in this category (1 = most popular)
                </label>
                <input
                  type="number"
                  min={1}
                  value={musicPopularity}
                  onChange={(e) => setMusicPopularity(e.target.value)}
                  placeholder="1"
                  className="mt-1.5 w-full rounded-xl border border-black/15 px-3.5 py-2.5 text-sm outline-none focus:border-[#171412]"
                />
                <p className="mt-1 text-[11px] text-black/55">
                  Basic events get the #1 song in each category, Popular gets the top 3, and Grand gets every song.
                  The top song is played by default on new events.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold">
                  Search Tags / Mood (comma separated)
                </label>
                <input
                  value={musicMoodTags}
                  onChange={(e) => setMusicMoodTags(e.target.value)}
                  placeholder="first dance, entrance, love, owambe"
                  className="mt-1.5 w-full rounded-xl border border-black/15 px-3.5 py-2.5 text-sm outline-none focus:border-[#171412]"
                />
              </div>

              {musicFormError && (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                  {musicFormError}
                </p>
              )}

              <button
                type="submit"
                disabled={busy || uploadingAudio}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#171412] px-5 py-3 text-xs font-bold text-white transition hover:bg-neutral-800 disabled:opacity-60"
              >
                <Music className="h-4 w-4" />
                {busy ? "Saving Song..." : "Add Song to Library"}
              </button>
            </form>

            {/* Uploaded Songs Library */}
            <div className="rounded-3xl border border-black/10 bg-white p-6 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-semibold">
                    Story Music Library ({storyMusic.length})
                  </h2>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    Active songs appear immediately in every host&apos;s searchable Music
                    Library.
                  </p>
                </div>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
                  <input
                    value={musicSearch}
                    onChange={(e) => setMusicSearch(e.target.value)}
                    placeholder="Filter songs..."
                    className="rounded-full border border-black/15 py-1.5 pl-8 pr-3.5 text-xs outline-none focus:border-[#171412]"
                  />
                </div>
              </div>

              {storyMusic.length === 0 ? (
                <div className="mt-6 rounded-2xl border border-dashed border-black/15 p-8 text-center text-sm text-neutral-500">
                  No songs in the library yet. Upload popular wedding, birthday, or gospel
                  tracks on the left so hosts can search and attach them easily.
                </div>
              ) : (
                <div className="mt-5 space-y-3">
                  {storyMusic
                    .filter((t) => {
                      const q = musicSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        t.title.toLowerCase().includes(q) ||
                        t.artist.toLowerCase().includes(q) ||
                        t.category.toLowerCase().includes(q) ||
                        t.moodTags.some((tag) => tag.toLowerCase().includes(q))
                      );
                    })
                    .map((track) => (
                      <div
                        key={track.id}
                        className="rounded-2xl border border-black/10 bg-[#FAF9F7] p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-[#171412]">
                                {track.title}
                              </span>
                              {track.artist && (
                                <span className="text-xs text-neutral-600">
                                  by {track.artist}
                                </span>
                              )}
                              <span className="rounded-full bg-black/5 px-2.5 py-0.5 text-[10px] font-bold text-neutral-700">
                                {track.category}
                              </span>
                              {track.durationLabel && (
                                <span className="font-mono text-[10px] text-neutral-500">
                                  {track.durationLabel}
                                </span>
                              )}
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  track.isActive
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-neutral-200 text-neutral-700"
                                }`}
                              >
                                {track.isActive ? "Active" : "Hidden"}
                              </span>
                            </div>
                            {track.moodTags.length > 0 && (
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {track.moodTags.map((tag) => (
                                  <span
                                    key={tag}
                                    className="rounded-full bg-white px-2 py-0.5 text-[10px] text-neutral-500"
                                  >
                                    #{tag}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleToggleMusicActive(track)}
                              className="rounded-full border border-black/15 bg-white px-3 py-1.5 text-xs font-bold hover:bg-neutral-100"
                            >
                              {track.isActive ? "Hide" : "Publish"}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleDeleteMusicTrack(track)}
                              className="rounded-full border border-red-200 bg-red-50 p-2 text-red-700 hover:bg-red-100"
                              aria-label={`Delete ${track.title}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <audio
                          controls
                          preload="none"
                          src={track.audioUrl}
                          className="mt-3 h-9 w-full"
                        />
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 5: MANAGE ADMINS ================= */}
        {tab === "admins" && (
          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            {/* Add New Admin Form */}
            <form
              onSubmit={handleAddAdmin}
              className="space-y-4 rounded-3xl border border-black/10 bg-white p-6 lg:col-span-5"
            >
              <div>
                <h2 className="font-display text-2xl font-semibold">Add New Admin</h2>
                <p className="mt-1 text-xs text-neutral-500">
                  Create a new admin account with a password so they can sign in at{" "}
                  <span className="font-mono">/admin/login</span> immediately, or leave
                  password blank to promote an existing user.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold">Full Name *</label>
                <input
                  required
                  value={adminFullName}
                  onChange={(e) => setAdminFullName(e.target.value)}
                  placeholder="Operations Manager"
                  className="mt-1.5 w-full rounded-xl border border-black/15 px-3.5 py-2.5 text-sm outline-none focus:border-[#171412]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold">Admin Email *</label>
                <input
                  type="email"
                  required
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="partner@eventic.ng"
                  className="mt-1.5 w-full rounded-xl border border-black/15 px-3.5 py-2.5 text-sm outline-none focus:border-[#171412]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold">Admin Role</label>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  {(
                    [
                      ["admin", "Admin"],
                      ["super_admin", "Super Admin"],
                    ] as [AdminRoleLevel, string][]
                  ).map(([level, label]) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setAdminRoleLevel(level)}
                      className={`rounded-xl border py-2 text-xs font-bold transition ${
                        adminRoleLevel === level
                          ? "border-[#171412] bg-[#171412] text-white"
                          : "border-black/15 text-neutral-700 hover:bg-neutral-50"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold">
                  Initial Password{" "}
                  <span className="font-normal text-neutral-500">
                    (required for new accounts; optional to promote existing user)
                  </span>
                </label>
                <div className="relative mt-1.5">
                  <input
                    type={showAdminPassword ? "text" : "password"}
                    minLength={6}
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full rounded-xl border border-black/15 px-3.5 py-2.5 pr-11 text-sm outline-none focus:border-[#171412]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPassword((v) => !v)}
                    aria-label={showAdminPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
                  >
                    {showAdminPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {adminFormError && (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                  {adminFormError}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#171412] px-5 py-3 text-xs font-bold text-white transition hover:bg-neutral-800 disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                {busy ? "Saving..." : "Add Admin Account"}
              </button>
            </form>

            {/* Authorized Administrators List */}
            <div className="rounded-3xl border border-black/10 bg-white p-6 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-2xl font-semibold">
                    Authorized Admins ({admins.length})
                  </h2>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    Synced with Supabase Auth &amp;{" "}
                    <span className="font-mono">admin_accounts</span>. Every admin signs in
                    at <span className="font-mono">/admin/login</span> and can reset their
                    password via 6-digit email OTP.
                  </p>
                </div>
              </div>

              <div className="mt-5 space-y-3">
                {admins.map((adm) => (
                  <div
                    key={adm.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-black/10 bg-[#FAF9F7] p-4"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[#171412]">
                          {adm.fullName}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                            adm.roleLevel === "super_admin"
                              ? "bg-[#171412] text-white"
                              : "bg-black/5 text-neutral-700"
                          }`}
                        >
                          {adm.isDefault
                            ? "Default Super Admin"
                            : adm.roleLevel === "super_admin"
                            ? "Super Admin"
                            : "Admin"}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            adm.status === "active"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {adm.status}
                        </span>
                      </div>
                      <p className="mt-1 font-mono text-xs text-neutral-600">
                        {adm.email}
                      </p>
                      <p className="mt-0.5 text-[11px] text-neutral-500">
                        Added by {adm.addedByEmail || "system"} ·{" "}
                        {new Date(adm.createdAt).toLocaleDateString()}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {adm.isDefault ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-800">
                          <Lock className="h-3 w-3" />
                          Protected
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleToggleAdminStatus(adm)}
                            className="rounded-full border border-black/15 bg-white px-3.5 py-1.5 text-xs font-bold hover:bg-neutral-100"
                          >
                            {adm.status === "active" ? "Revoke" : "Reactivate"}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleRemoveAdmin(adm)}
                            className="rounded-full border border-red-200 bg-red-50 p-2 text-red-700 hover:bg-red-100"
                            aria-label={`Remove ${adm.email}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 5: GENERAL SETTINGS ================= */}
        {tab === "settings" && (
          <form onSubmit={handleSaveSettings} className="mt-6 grid gap-6 lg:grid-cols-12">
            <div className="space-y-6 rounded-2xl border border-black/10 bg-white p-6 lg:col-span-8">
              <div>
                <h2 className="font-display text-xl font-semibold">
                  General Platform Settings
                </h2>
                <p className="mt-1 text-xs text-neutral-500">
                  Changes apply across pricing, new host signups, and default event theming.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-bold text-neutral-700">
                    Platform Name
                  </label>
                  <input
                    value={settings.platformName}
                    onChange={(e) =>
                      setSettings({ ...settings, platformName: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-black/15 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-neutral-700">
                    Support Email
                  </label>
                  <input
                    type="email"
                    value={settings.supportEmail}
                    onChange={(e) =>
                      setSettings({ ...settings, supportEmail: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-black/15 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-neutral-700">
                    Support WhatsApp
                  </label>
                  <input
                    value={settings.supportWhatsapp}
                    onChange={(e) =>
                      setSettings({ ...settings, supportWhatsapp: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-black/15 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-neutral-700">
                    Platform Cut on Guest Gifts (%, 0 = Celebrant keeps 100%)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="20"
                    value={settings.paystackFeePercent}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        paystackFeePercent: Number(e.target.value) || 0,
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-black/15 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="border-t border-black/10 pt-5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                  One-Time Event Package Pricing (₦)
                </h3>
                <div className="mt-3 grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="text-xs font-bold">Basic</label>
                    <input
                      type="number"
                      value={settings.celebrationPriceNgn}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          celebrationPriceNgn: Number(e.target.value) || 0,
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-black/15 px-3.5 py-2.5 text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold">Popular</label>
                    <input
                      type="number"
                      value={settings.royalPriceNgn}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          royalPriceNgn: Number(e.target.value) || 0,
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-black/15 px-3.5 py-2.5 text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold">Grand</label>
                    <input
                      type="number"
                      value={settings.grandPriceNgn}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          grandPriceNgn: Number(e.target.value) || 0,
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-black/15 px-3.5 py-2.5 text-sm font-semibold"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-3 border-t border-black/10 pt-5 text-sm">
                <label className="flex items-center justify-between gap-4">
                  <div>
                    <p className="font-semibold">Allow self-serve host signups</p>
                    <p className="text-xs text-neutral-500">
                      Let celebrants pay and create events directly from the checkout page.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.allowPublicSignups}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        allowPublicSignups: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-[#171412]"
                  />
                </label>

                <label className="flex items-center justify-between gap-4">
                  <div>
                    <p className="font-semibold">Require admin approval before going live</p>
                    <p className="text-xs text-neutral-500">
                      New host signups start as pending and sites stay in draft until you approve them.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.requireHostApproval}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        requireHostApproval: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-[#171412]"
                  />
                </label>

                <label className="flex items-center justify-between gap-4">
                  <div>
                    <p className="font-semibold">Maintenance mode</p>
                    <p className="text-xs text-neutral-500">
                      Pause new checkouts while maintaining existing live event pages.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.maintenanceMode}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        maintenanceMode: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-[#171412]"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-full bg-[#171412] px-6 py-3 text-xs font-bold text-white hover:bg-neutral-800 disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {busy ? "Saving..." : "Save Platform Settings"}
              </button>
            </div>

            {/* Default Two-Colour Palette Preview */}
            <div className="space-y-4 rounded-2xl border border-black/10 bg-white p-6 lg:col-span-4">
              <h3 className="font-display text-lg font-semibold">
                Default Two-Colour Pair
              </h3>
              <p className="text-xs text-neutral-500">
                Starting colours for newly created events before hosts pick their own two colours.
              </p>

              <div className="grid grid-cols-2 gap-3">
                <label className="block rounded-xl border border-black/10 p-3 text-xs">
                  <span className="font-bold">Colour 1</span>
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      type="color"
                      value={settings.defaultPrimaryColor}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          defaultPrimaryColor: e.target.value,
                        })
                      }
                      className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent"
                    />
                    <span className="font-mono text-[11px]">
                      {settings.defaultPrimaryColor}
                    </span>
                  </div>
                </label>

                <label className="block rounded-xl border border-black/10 p-3 text-xs">
                  <span className="font-bold">Colour 2</span>
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      type="color"
                      value={settings.defaultSecondaryColor}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          defaultSecondaryColor: e.target.value,
                        })
                      }
                      className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent"
                    />
                    <span className="font-mono text-[11px]">
                      {settings.defaultSecondaryColor}
                    </span>
                  </div>
                </label>
              </div>

              <div
                className="rounded-2xl border p-4"
                style={{
                  backgroundColor: previewPalette.bg,
                  borderColor: previewPalette.border,
                  color: previewPalette.ink,
                }}
              >
                <p
                  className="text-[10px] font-bold uppercase tracking-widest"
                  style={{ color: previewPalette.accent }}
                >
                  Derived Theme Preview
                </p>
                <p className="mt-1 font-display text-lg font-semibold">
                  Balanced Contrast Palette
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold"
                    style={{
                      backgroundColor: previewPalette.accent,
                      color: previewPalette.accentOnText,
                    }}
                  >
                    <Check className="h-3 w-3" />
                    Primary Button
                  </span>
                  <span
                    className="rounded-full px-3 py-1 text-[11px] font-bold"
                    style={{
                      backgroundColor: previewPalette.secondarySoft,
                      color: previewPalette.secondaryDeep,
                    }}
                  >
                    Accent Tag
                  </span>
                </div>
              </div>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
