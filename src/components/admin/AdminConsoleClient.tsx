"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Ban,
  Calendar,
  Check,
  CheckCircle2,
  ExternalLink,
  Plus,
  Save,
  Settings,
  Shield,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import {
  formatNgn,
  type EventType,
  type FullEventBundle,
  type HostAccount,
  type HostSignupStatus,
  type PlanTier,
  type PlatformSettings,
} from "@/lib/types";
import { deriveEventPalette } from "@/lib/theme-engine";
import { LogoutButton } from "@/components/LogoutButton";

type AdminTab = "hosts" | "events" | "settings";

export function AdminConsoleClient({
  initialEvents,
  initialHosts,
  initialSettings,
}: {
  initialEvents: FullEventBundle[];
  initialHosts: HostAccount[];
  initialSettings: PlatformSettings;
}) {
  const [tab, setTab] = useState<AdminTab>("hosts");
  const [events, setEvents] = useState<FullEventBundle[]>(initialEvents);
  const [hosts, setHosts] = useState<HostAccount[]>(initialHosts);
  const [settings, setSettings] = useState<PlatformSettings>(initialSettings);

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

        {/* ================= TAB 3: GENERAL SETTINGS ================= */}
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
