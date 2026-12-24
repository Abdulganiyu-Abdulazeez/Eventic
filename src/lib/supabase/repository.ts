import crypto from "node:crypto";
import { createServiceClient } from "@/lib/supabase/admin";
import { createClient as createCookieServerClient } from "@/lib/supabase/server";
import { normalizeHex } from "@/lib/theme-engine";
import { isSafeSlug } from "@/lib/security";

/**
 * Private event columns (payout, payment, discount and contact details) are readable with the
 * secret key only. Without it, as on preview deployments, ask for the public ones (migration 14).
 */
const EVENT_COLUMNS: string =
  process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
    ? "*"
    : "id,host_id,slug,hashtag,event_type,title,subtitle,celebrant_names,tagline,hero_image_url,venue_image_url,audio_url,event_date,event_end_time,city,venue_name,venue_address,map_url,public_transport_directions,dress_code_title,dress_code_note,primary_color,secondary_color,color_swatches,prayer_or_quote,rsvp_deadline,guest_capacity,enable_welcome_curtain,enable_custom_gifts,enable_cash_gifts,enable_outfit_booking,enable_directions,enable_schedule,enable_dress_code,enable_gifts,enable_rsvp,enable_wishes,enable_contacts,plan_tier,payment_status,is_published,is_demo,design,created_at,updated_at";

async function getDbClient() {
  if (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return createServiceClient();
  }
  const cookieClient = await createCookieServerClient();
  return cookieClient ?? createServiceClient();
}
import type {
  AdminAccountRecord,
  AdminAccountStatus,
  AdminRoleLevel,
  CashGift,
  DiscountCodeRecord,
  DiscountPlanTarget,
  DiscountType,
  EventCoordinator,
  EventRecord,
  FullEventBundle,
  GiftItem,
  GiftPledge,
  GuestDua,
  HostAccount,
  HostSignupStatus,
  OutfitItem,
  OutfitOrder,
  PaymentTransactionKind,
  PaymentTransactionRecord,
  PaymentTransactionStatus,
  PlatformSettings,
  RsvpRecord,
  ScheduleItem,
  StoryMusicTrack,
} from "@/lib/types";

type Row = Record<string, unknown>;

function mapEvent(r: Row): EventRecord {
  const swatches = Array.isArray(r.color_swatches)
    ? (r.color_swatches as EventRecord["colorSwatches"])
    : [];
  return {
    id: String(r.id),
    hostId: String(r.host_id),
    slug: String(r.slug),
    hashtag: String(r.hashtag || ""),
    eventType: (r.event_type as EventRecord["eventType"]) || "wedding",
    title: String(r.title || ""),
    subtitle: String(r.subtitle || ""),
    celebrantNames: String(r.celebrant_names || ""),
    tagline: String(r.tagline || ""),
    heroImageUrl: r.hero_image_url ? String(r.hero_image_url) : undefined,
    venueImageUrl: r.venue_image_url ? String(r.venue_image_url) : undefined,
    audioUrl: r.audio_url ? String(r.audio_url) : undefined,
    eventDate: String(r.event_date),
    eventEndTime: r.event_end_time ? String(r.event_end_time) : undefined,
    city: String(r.city || ""),
    venueName: String(r.venue_name || ""),
    venueAddress: String(r.venue_address || ""),
    mapUrl: r.map_url ? String(r.map_url) : undefined,
    publicTransportDirections: r.public_transport_directions
      ? String(r.public_transport_directions)
      : undefined,
    dressCodeTitle: String(r.dress_code_title || "Colour Code & Attire"),
    dressCodeNote: String(r.dress_code_note || ""),
    primaryColor: normalizeHex(
      r.primary_color ? String(r.primary_color) : swatches[0]?.hex,
      "#AF390A"
    ),
    secondaryColor: normalizeHex(
      r.secondary_color ? String(r.secondary_color) : swatches[1]?.hex,
      "#C8A044"
    ),
    colorSwatches: swatches,
    prayerOrQuote: (r.prayer_or_quote as EventRecord["prayerOrQuote"]) || undefined,
    bankDetails: (r.bank_details as EventRecord["bankDetails"]) || undefined,
    contacts: Array.isArray(r.contacts) ? (r.contacts as EventRecord["contacts"]) : [],
    rsvpDeadline: r.rsvp_deadline ? String(r.rsvp_deadline) : undefined,
    guestCapacity: Number(r.guest_capacity) || 300,
    enableWelcomeCurtain: Boolean(r.enable_welcome_curtain),
    enableDirections: r.enable_directions !== false,
    enableSchedule: r.enable_schedule !== false,
    enableDressCode: r.enable_dress_code !== false,
    enableGifts: r.enable_gifts !== false,
    enableCustomGifts: Boolean(r.enable_custom_gifts),
    enableCashGifts: Boolean(r.enable_cash_gifts),
    enableOutfitBooking: Boolean(r.enable_outfit_booking),
    enableRsvp: r.enable_rsvp !== false,
    enableWishes: r.enable_wishes !== false,
    enableContacts: r.enable_contacts !== false,
    planTier: (r.plan_tier as EventRecord["planTier"]) || "royal",
    paymentStatus: (r.payment_status as EventRecord["paymentStatus"]) || "paid",
    paystackReference: r.paystack_reference ? String(r.paystack_reference) : undefined,
    discountCode: r.discount_code ? String(r.discount_code) : undefined,
    discountAmountNgn:
      r.discount_amount_ngn != null ? Number(r.discount_amount_ngn) : undefined,
    isPublished: Boolean(r.is_published),
    isDemo: Boolean(r.is_demo),
    design: (r.design as EventRecord["design"]) || undefined,
    createdAt: String(r.created_at),
  };
}

function mapSchedule(r: Row): ScheduleItem {
  return {
    id: String(r.id),
    eventId: String(r.event_id),
    timeLabel: String(r.time_label),
    title: String(r.title),
    description: String(r.description || ""),
    sortOrder: Number(r.sort_order) || 0,
    isHidden: r.is_hidden === true,
  };
}

function mapGift(r: Row): GiftItem {
  return {
    id: String(r.id),
    eventId: String(r.event_id),
    title: String(r.title),
    description: String(r.description || ""),
    category: String(r.category || "Wishlist"),
    estimatedPriceNgn: Number(r.estimated_price_ngn) || 0,
    imageUrl: String(r.image_url || ""),
    storeUrl: r.store_url ? String(r.store_url) : undefined,
    quantityNeeded: Number(r.quantity_needed) || 1,
    quantityPledged: Number(r.quantity_pledged) || 0,
    isCustomGuestGift: Boolean(r.is_custom_guest_gift),
    submittedByName: r.submitted_by_name ? String(r.submitted_by_name) : undefined,
    sortOrder: Number(r.sort_order) || 0,
    createdAt: String(r.created_at),
  };
}

function mapPledge(r: Row, giftMap: Map<string, string>): GiftPledge {
  const gid = r.gift_item_id ? String(r.gift_item_id) : undefined;
  return {
    id: String(r.id),
    eventId: String(r.event_id),
    giftItemId: gid,
    giftTitle:
      (r.custom_item_name ? String(r.custom_item_name) : undefined) ||
      (gid ? giftMap.get(gid) : undefined) ||
      "Gift",
    pledgeType: (r.pledge_type as GiftPledge["pledgeType"]) || "item",
    guestName: String(r.guest_name),
    guestEmail: r.guest_email ? String(r.guest_email) : undefined,
    guestPhone: String(r.guest_phone),
    amountNgn: Number(r.amount_ngn) || 0,
    promisedDate: r.promised_date ? String(r.promised_date) : undefined,
    isAnonymous: Boolean(r.is_anonymous),
    customItemName: r.custom_item_name ? String(r.custom_item_name) : undefined,
    customItemImageUrl: r.custom_item_image_url
      ? String(r.custom_item_image_url)
      : undefined,
    note: r.note ? String(r.note) : undefined,
    paymentStatus: (r.payment_status as GiftPledge["paymentStatus"]) || "pledged",
    paystackReference: r.paystack_reference ? String(r.paystack_reference) : undefined,
    createdAt: String(r.created_at),
  };
}

function mapCashGift(r: Row): CashGift {
  return {
    id: String(r.id),
    eventId: String(r.event_id),
    guestName: String(r.guest_name),
    guestEmail: String(r.guest_email),
    guestPhone: String(r.guest_phone),
    amountNgn: Number(r.amount_ngn) || 0,
    giftMode: (r.gift_mode as CashGift["giftMode"]) || "pledge",
    promisedDate: r.promised_date ? String(r.promised_date) : undefined,
    isAnonymous: Boolean(r.is_anonymous),
    message: r.message ? String(r.message) : undefined,
    paymentStatus: (r.payment_status as CashGift["paymentStatus"]) || "pledged",
    paystackReference: r.paystack_reference ? String(r.paystack_reference) : undefined,
    createdAt: String(r.created_at),
  };
}

function mapOutfit(r: Row): OutfitItem {
  return {
    id: String(r.id),
    eventId: String(r.event_id),
    name: String(r.name),
    description: String(r.description || ""),
    audienceTag: String(r.audience_tag || "All Guests"),
    priceNgn: Number(r.price_ngn) || 0,
    imageUrl: String(r.image_url || ""),
    availableSizes: Array.isArray(r.available_sizes)
      ? (r.available_sizes as string[])
      : ["Standard"],
    stockQuantity: Number(r.stock_quantity) || 0,
    soldQuantity: Number(r.sold_quantity) || 0,
    orderDeadline: r.order_deadline ? String(r.order_deadline) : undefined,
  };
}

function mapOutfitOrder(r: Row, outfitMap: Map<string, string>): OutfitOrder {
  const oid = String(r.outfit_item_id);
  return {
    id: String(r.id),
    eventId: String(r.event_id),
    outfitItemId: oid,
    outfitName: outfitMap.get(oid) || "Outfit",
    guestName: String(r.guest_name),
    guestEmail: String(r.guest_email),
    guestPhone: String(r.guest_phone),
    sizeOrOption: String(r.size_or_option),
    quantity: Number(r.quantity) || 1,
    totalAmountNgn: Number(r.total_amount_ngn) || 0,
    deliveryNote: r.delivery_note ? String(r.delivery_note) : undefined,
    paymentStatus: (r.payment_status as OutfitOrder["paymentStatus"]) || "paid",
    paystackReference: r.paystack_reference ? String(r.paystack_reference) : undefined,
    createdAt: String(r.created_at),
  };
}

function mapCoordinator(r: Row): EventCoordinator {
  return {
    id: String(r.id),
    eventId: String(r.event_id),
    email: String(r.email || "").trim().toLowerCase(),
    fullName: String(r.full_name || ""),
    role: String(r.role || "coordinator"),
    addedByEmail: r.added_by_email ? String(r.added_by_email) : null,
    createdAt: String(r.created_at),
  };
}

function mapRsvp(r: Row): RsvpRecord {
  return {
    id: String(r.id),
    eventId: String(r.event_id),
    guestName: String(r.guest_name),
    guestEmail: r.guest_email ? String(r.guest_email) : undefined,
    guestPhone: String(r.guest_phone),
    guestsCount: Number(r.guests_count) || 1,
    partySide: String(r.party_side || "General Guest"),
    dietaryOrNote: r.dietary_or_note ? String(r.dietary_or_note) : undefined,
    accessCode: String(r.access_code),
    checkedIn: Boolean(r.checked_in),
    createdAt: String(r.created_at),
  };
}

function mapDua(r: Row): GuestDua {
  return {
    id: String(r.id),
    eventId: String(r.event_id),
    guestName: String(r.guest_name || ""),
    message: String(r.message || ""),
    isAnonymous: Boolean(r.is_anonymous),
    isHidden: Boolean(r.is_hidden),
    ameenCount: Number(r.ameen_count) || 0,
    createdAt: String(r.created_at),
  };
}

function mapHost(r: Row): HostAccount {
  return {
    id: String(r.id),
    fullName: String(r.full_name),
    email: String(r.email),
    phone: String(r.phone || ""),
    city: String(r.city || "Lagos"),
    plannedEventType:
      (r.planned_event_type as HostAccount["plannedEventType"]) || "wedding",
    planTier: (r.plan_tier as HostAccount["planTier"]) || "royal",
    status: (r.status as HostSignupStatus) || "pending",
    notes: r.notes ? String(r.notes) : undefined,
    createdAt: String(r.created_at),
  };
}

function mapSettings(r: Row): PlatformSettings {
  return {
    platformName: String(r.platform_name || "Eventic"),
    supportEmail: String(r.support_email || "hello@eventic.ng"),
    supportWhatsapp: String(r.support_whatsapp || "+234 800 383 6842"),
    paystackFeePercent: Number(r.paystack_fee_percent ?? 0),
    celebrationPriceNgn: Number(r.celebration_price_ngn ?? 20000),
    royalPriceNgn: Number(r.royal_price_ngn ?? 30000),
    grandPriceNgn: Number(r.grand_price_ngn ?? 50000),
    requireHostApproval: Boolean(r.require_host_approval),
    allowPublicSignups: Boolean(r.allow_public_signups ?? true),
    maintenanceMode: Boolean(r.maintenance_mode),
    defaultPrimaryColor: normalizeHex(
      r.default_primary_color ? String(r.default_primary_color) : undefined,
      "#AF390A"
    ),
    defaultSecondaryColor: normalizeHex(
      r.default_secondary_color ? String(r.default_secondary_color) : undefined,
      "#C8A044"
    ),
    updatedAt: String(r.updated_at || new Date().toISOString()),
  };
}

async function resolveEventIdBySlug(slug: string): Promise<string | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const clean = decodeURIComponent(slug).replace(/^#/, "").trim();
  if (!clean) return null;
  const { data } = await sb
    .from("events")
    .select("id")
    .or(`slug.ilike.${clean},hashtag.ilike.#${clean},hashtag.ilike.${clean}`)
    .limit(1)
    .maybeSingle();
  return data?.id ? String(data.id) : null;
}

async function hydrateBundle(eventRow: Row): Promise<FullEventBundle> {
  const sb = await getDbClient();
  if (!sb) throw new Error("Supabase not configured.");

  const event = mapEvent(eventRow);
  const [schRes, giftRes, pledgeRes, cashRes, outfitRes, orderRes, rsvpRes, coordRes, duaRes, reciteRes] =
    await Promise.all([
      sb
        .from("event_schedule_items")
        .select("*")
        .eq("event_id", event.id)
        .order("sort_order", { ascending: true }),
      sb
        .from("gift_items")
        .select("*")
        .eq("event_id", event.id)
        .order("sort_order", { ascending: true }),
      sb
        .from("gift_pledges")
        .select("*")
        .eq("event_id", event.id)
        .order("created_at", { ascending: false }),
      sb
        .from("cash_gifts")
        .select("*")
        .eq("event_id", event.id)
        .order("created_at", { ascending: false }),
      sb
        .from("outfit_items")
        .select("*")
        .eq("event_id", event.id)
        .order("created_at", { ascending: true }),
      sb
        .from("outfit_orders")
        .select("*")
        .eq("event_id", event.id)
        .order("created_at", { ascending: false }),
      sb
        .from("rsvps")
        .select("*")
        .eq("event_id", event.id)
        .order("created_at", { ascending: false }),
      sb
        .from("event_coordinators")
        .select("*")
        .eq("event_id", event.id)
        .order("created_at", { ascending: true }),
      sb
        .from("event_duas")
        .select("*")
        .eq("event_id", event.id)
        .order("created_at", { ascending: false })
        .limit(300),
      // Before migration 15 this comes back empty and the page simply shows no shared totals
      sb.from("event_recitations").select("prayer_id,total").eq("event_id", event.id),
    ]);

  const gifts = (giftRes.data || []).map((r) => mapGift(r as Row));
  const giftMap = new Map(gifts.map((g) => [g.id, g.title]));
  const outfits = (outfitRes.data || []).map((r) => mapOutfit(r as Row));
  const outfitMap = new Map(outfits.map((o) => [o.id, o.name]));
  const coordinators = (coordRes.data || []).map((r) => mapCoordinator(r as Row));
  event.coordinatorEmails = coordinators.map((c) => c.email);

  return {
    event,
    schedule: (schRes.data || []).map((r) => mapSchedule(r as Row)),
    gifts,
    pledges: (pledgeRes.data || []).map((r) => mapPledge(r as Row, giftMap)),
    cashGifts: (cashRes.data || []).map((r) => mapCashGift(r as Row)),
    outfits,
    outfitOrders: (orderRes.data || []).map((r) =>
      mapOutfitOrder(r as Row, outfitMap)
    ),
    rsvps: (rsvpRes.data || []).map((r) => mapRsvp(r as Row)),
    coordinators,
    duas: (duaRes.data || []).map((r) => mapDua(r as Row)),
    recitations: Object.fromEntries(
      (reciteRes.data || []).map((r) => [String(r.prayer_id), Number(r.total) || 0])
    ),
  };
}

// ============================================================
// PLATFORM SETTINGS & HOSTS
// ============================================================
export async function sbGetPlatformSettings(): Promise<PlatformSettings | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const { data, error } = await sb
    .from("platform_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();
  if (error || !data) return null;
  return mapSettings(data as Row);
}

export async function sbUpdatePlatformSettings(
  patch: Partial<PlatformSettings>
): Promise<PlatformSettings | null> {
  const sb = await getDbClient();
  if (!sb) return null;

  const payload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (patch.platformName !== undefined) payload.platform_name = patch.platformName;
  if (patch.supportEmail !== undefined) payload.support_email = patch.supportEmail;
  if (patch.supportWhatsapp !== undefined) payload.support_whatsapp = patch.supportWhatsapp;
  if (patch.paystackFeePercent !== undefined) payload.paystack_fee_percent = patch.paystackFeePercent;
  if (patch.celebrationPriceNgn !== undefined) payload.celebration_price_ngn = patch.celebrationPriceNgn;
  if (patch.royalPriceNgn !== undefined) payload.royal_price_ngn = patch.royalPriceNgn;
  if (patch.grandPriceNgn !== undefined) payload.grand_price_ngn = patch.grandPriceNgn;
  if (patch.requireHostApproval !== undefined) payload.require_host_approval = patch.requireHostApproval;
  if (patch.allowPublicSignups !== undefined) payload.allow_public_signups = patch.allowPublicSignups;
  if (patch.maintenanceMode !== undefined) payload.maintenance_mode = patch.maintenanceMode;
  if (patch.defaultPrimaryColor !== undefined) payload.default_primary_color = patch.defaultPrimaryColor;
  if (patch.defaultSecondaryColor !== undefined) payload.default_secondary_color = patch.defaultSecondaryColor;

  const { data, error } = await sb
    .from("platform_settings")
    .update(payload)
    .eq("id", 1)
    .select("*")
    .single();
  if (error || !data) return null;
  return mapSettings(data as Row);
}

export async function sbListHosts(): Promise<HostAccount[] | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const { data, error } = await sb
    .from("host_signups")
    .select("*")
    .order("created_at", { ascending: false });
  if (error || !data) return null;
  return data.map((r) => mapHost(r as Row));
}

export async function sbCreateHost(input: {
  fullName: string;
  email: string;
  phone: string;
  city?: string;
  plannedEventType?: EventRecord["eventType"];
  planTier?: EventRecord["planTier"];
  status?: HostSignupStatus;
  notes?: string;
}): Promise<HostAccount | null> {
  const sb = await getDbClient();
  if (!sb) return null;

  const { data, error } = await sb
    .from("host_signups")
    .upsert(
      {
        full_name: input.fullName.trim(),
        email: input.email.trim().toLowerCase(),
        phone: input.phone.trim() || "—",
        city: input.city?.trim() || "Lagos",
        planned_event_type: input.plannedEventType || "wedding",
        plan_tier: input.planTier || "royal",
        status: input.status || "pending",
        notes: input.notes?.trim() || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "email" }
    )
    .select("*")
    .single();

  if (error || !data) return null;
  return mapHost(data as Row);
}

export async function sbUpdateHost(
  hostId: string,
  patch: Partial<
    Pick<HostAccount, "status" | "planTier" | "notes" | "fullName" | "phone" | "city">
  >
): Promise<HostAccount | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const payload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (patch.status !== undefined) payload.status = patch.status;
  if (patch.planTier !== undefined) payload.plan_tier = patch.planTier;
  if (patch.notes !== undefined) payload.notes = patch.notes;
  if (patch.fullName !== undefined) payload.full_name = patch.fullName;
  if (patch.phone !== undefined) payload.phone = patch.phone;
  if (patch.city !== undefined) payload.city = patch.city;

  const { data, error } = await sb
    .from("host_signups")
    .update(payload)
    .eq("id", hostId)
    .select("*")
    .maybeSingle();
  if (error || !data) return null;
  return mapHost(data as Row);
}

export async function sbDeleteHost(hostId: string): Promise<boolean | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const { error } = await sb.from("host_signups").delete().eq("id", hostId);
  return !error;
}

// ============================================================
// EVENTS
// ============================================================
export async function sbListEvents(): Promise<FullEventBundle[] | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const { data, error } = await sb
    .from("events")
    .select<string, Row>(EVENT_COLUMNS)
    .order("created_at", { ascending: false });
  if (error || !data) return null;
  return Promise.all(data.map((row) => hydrateBundle(row as Row)));
}

export async function sbGetEventBySlug(
  slug: string
): Promise<FullEventBundle | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const clean = decodeURIComponent(slug).replace(/^#/, "").trim();
  // Only [A-Za-z0-9-] may reach the PostgREST .or() filter (no wildcards, commas or dots)
  if (!clean || !isSafeSlug(clean)) return null;
  const { data, error } = await sb
    .from("events")
    .select<string, Row>(EVENT_COLUMNS)
    .or(`slug.ilike.${clean},hashtag.ilike.#${clean},hashtag.ilike.${clean}`)
    .limit(1)
    .maybeSingle();
  // An outage must not look like a missing event
  if (error) throw new Error("Could not load this event. Please try again.");
  if (data) return hydrateBundle(data as Row);
  // A link this event used before the host changed it
  const { data: moved } = await sb
    .from("events")
    .select<string, Row>(EVENT_COLUMNS)
    .contains("design", { oldSlugs: [clean.toLowerCase()] })
    .limit(1)
    .maybeSingle();
  return moved ? hydrateBundle(moved as Row) : null;
}

export async function sbGetEventByPaystackReference(
  reference: string
): Promise<FullEventBundle | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const { data, error } = await sb
    .from("events")
    .select<string, Row>(EVENT_COLUMNS)
    .eq("paystack_reference", reference)
    .maybeSingle();
  if (error || !data) return null;
  return hydrateBundle(data as Row);
}

export async function sbSlugExists(slug: string): Promise<boolean> {
  const sb = await getDbClient();
  if (!sb) return false;
  const { data } = await sb
    .from("events")
    .select("id")
    .ilike("slug", slug)
    .limit(1)
    .maybeSingle();
  return Boolean(data?.id);
}

export async function sbCreateEvent(input: {
  hostId: string;
  slug: string;
  hashtag: string;
  eventType: EventRecord["eventType"];
  title: string;
  subtitle: string;
  celebrantNames: string;
  tagline: string;
  heroImageUrl?: string;
  venueImageUrl?: string;
  audioUrl?: string;
  eventDate: string;
  eventEndTime?: string;
  city: string;
  venueName: string;
  venueAddress: string;
  mapUrl?: string;
  publicTransportDirections?: string;
  dressCodeTitle: string;
  dressCodeNote: string;
  primaryColor: string;
  secondaryColor: string;
  colorSwatches: EventRecord["colorSwatches"];
  prayerOrQuote?: EventRecord["prayerOrQuote"];
  bankDetails?: EventRecord["bankDetails"];
  contacts: EventRecord["contacts"];
  rsvpDeadline?: string;
  guestCapacity: number;
  enableWelcomeCurtain: boolean;
  enableOutfitBooking?: boolean;
  planTier: EventRecord["planTier"];
  paystackReference?: string;
  discountCode?: string;
  discountAmountNgn?: number;
  isPublished: boolean;
  design?: EventRecord["design"];
  defaultSchedule: Array<{ timeLabel: string; title: string; description: string }>;
}): Promise<FullEventBundle | null> {
  const sb = await getDbClient();
  if (!sb) return null;

  // Idempotency guard: if this payment reference already created an event, return it
  if (input.paystackReference) {
    const existing = await sbGetEventByPaystackReference(input.paystackReference);
    if (existing) return existing;
  }

  let finalSlug = input.slug;
  if (await sbSlugExists(finalSlug)) {
    finalSlug = `${finalSlug}-${crypto.randomBytes(2).toString("hex")}`;
  }

  const { data: created, error } = await sb
    .from("events")
    .insert({
      host_id: input.hostId,
      slug: finalSlug,
      hashtag: input.hashtag,
      event_type: input.eventType,
      title: input.title,
      subtitle: input.subtitle,
      celebrant_names: input.celebrantNames,
      tagline: input.tagline,
      hero_image_url: input.heroImageUrl || null,
      venue_image_url: input.venueImageUrl || null,
      audio_url: input.audioUrl || null,
      event_date: input.eventDate,
      event_end_time: input.eventEndTime || null,
      city: input.city,
      venue_name: input.venueName,
      venue_address: input.venueAddress,
      map_url: input.mapUrl || null,
      public_transport_directions: input.publicTransportDirections || null,
      dress_code_title: input.dressCodeTitle,
      dress_code_note: input.dressCodeNote,
      primary_color: input.primaryColor,
      secondary_color: input.secondaryColor,
      color_swatches: input.colorSwatches,
      prayer_or_quote: input.prayerOrQuote || null,
      bank_details: input.bankDetails || null,
      contacts: input.contacts,
      rsvp_deadline: input.rsvpDeadline || null,
      guest_capacity: input.guestCapacity,
      enable_welcome_curtain: input.enableWelcomeCurtain,
      enable_custom_gifts: true,
      enable_cash_gifts: true,
      enable_outfit_booking: input.enableOutfitBooking ?? input.planTier === "grand",
      plan_tier: input.planTier,
      payment_status: "paid",
      paystack_reference: input.paystackReference || null,
      discount_code: input.discountCode || null,
      discount_amount_ngn: Math.max(0, Number(input.discountAmountNgn) || 0),
      is_published: input.isPublished,
      ...(input.design ? { design: input.design } : {}),
    })
    .select("*")
    .single();

  if (error || !created) {
    // Handle race condition on unique paystack_reference
    if (input.paystackReference) {
      const existing = await sbGetEventByPaystackReference(input.paystackReference);
      if (existing) return existing;
    }
    throw new Error(error?.message || "Failed to save event to database.");
  }

  if (input.defaultSchedule.length > 0) {
    await sb.from("event_schedule_items").insert(
      input.defaultSchedule.map((s, idx) => ({
        event_id: created.id,
        time_label: s.timeLabel,
        title: s.title,
        description: s.description,
        sort_order: idx + 1,
      }))
    );
  }

  return hydrateBundle(created as Row);
}

export async function sbUpdateEvent(
  slug: string,
  patch: Partial<EventRecord> & { schedule?: ScheduleItem[] }
): Promise<FullEventBundle | null> {
  const sb = await getDbClient();
  if (!sb) return null;

  const eventId = await resolveEventIdBySlug(slug);
  if (!eventId) return null;

  const payload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  let nextSlug = slug;
  if (patch.slug !== undefined && patch.slug.trim()) {
    const candidate = patch.slug.trim().toLowerCase();
    if (candidate !== slug.toLowerCase()) {
      const { data: conflict } = await sb
        .from("events")
        .select("id")
        .ilike("slug", candidate)
        .neq("id", eventId)
        .limit(1)
        .maybeSingle();
      if (conflict?.id) {
        throw new Error(
          `The hashtag link /${candidate} is already used by another event. Choose a different hashtag.`
        );
      }
      payload.slug = candidate;
      nextSlug = candidate;
    }
  }
  if (patch.title !== undefined) payload.title = patch.title;
  if (patch.subtitle !== undefined) payload.subtitle = patch.subtitle;
  if (patch.celebrantNames !== undefined) payload.celebrant_names = patch.celebrantNames;
  if (patch.eventType !== undefined) payload.event_type = patch.eventType;
  if (patch.hashtag !== undefined) payload.hashtag = patch.hashtag;
  if (patch.tagline !== undefined) payload.tagline = patch.tagline;
  if (patch.heroImageUrl !== undefined) payload.hero_image_url = patch.heroImageUrl;
  if (patch.venueImageUrl !== undefined) payload.venue_image_url = patch.venueImageUrl;
  if (patch.audioUrl !== undefined) payload.audio_url = patch.audioUrl;
  if (patch.eventDate !== undefined && patch.eventDate) payload.event_date = patch.eventDate;
  if (patch.eventEndTime !== undefined) payload.event_end_time = patch.eventEndTime || null;
  if (patch.rsvpDeadline !== undefined) payload.rsvp_deadline = patch.rsvpDeadline || null;
  if (patch.dressCodeTitle !== undefined) payload.dress_code_title = patch.dressCodeTitle;
  if (patch.venueName !== undefined) payload.venue_name = patch.venueName;
  if (patch.venueAddress !== undefined) payload.venue_address = patch.venueAddress;
  if (patch.city !== undefined) payload.city = patch.city;
  if (patch.mapUrl !== undefined) payload.map_url = patch.mapUrl;
  if (patch.publicTransportDirections !== undefined) {
    payload.public_transport_directions = patch.publicTransportDirections;
  }
  if (patch.dressCodeNote !== undefined) payload.dress_code_note = patch.dressCodeNote;
  if (patch.primaryColor !== undefined) payload.primary_color = patch.primaryColor;
  if (patch.secondaryColor !== undefined) payload.secondary_color = patch.secondaryColor;
  if (patch.colorSwatches !== undefined) payload.color_swatches = patch.colorSwatches;
  if (patch.prayerOrQuote !== undefined) payload.prayer_or_quote = patch.prayerOrQuote;
  if (patch.bankDetails !== undefined) {
    payload.bank_details = patch.bankDetails;
    payload.paystack_subaccount_code = patch.bankDetails?.subaccountCode || null;
  }
  if (patch.design !== undefined) payload.design = patch.design;
  if (patch.contacts !== undefined) payload.contacts = patch.contacts;
  if (patch.enableWelcomeCurtain !== undefined) payload.enable_welcome_curtain = patch.enableWelcomeCurtain;
  if (patch.enableDirections !== undefined) payload.enable_directions = patch.enableDirections;
  if (patch.enableSchedule !== undefined) payload.enable_schedule = patch.enableSchedule;
  if (patch.enableDressCode !== undefined) payload.enable_dress_code = patch.enableDressCode;
  if (patch.enableGifts !== undefined) payload.enable_gifts = patch.enableGifts;
  if (patch.enableCustomGifts !== undefined) payload.enable_custom_gifts = patch.enableCustomGifts;
  if (patch.enableCashGifts !== undefined) payload.enable_cash_gifts = patch.enableCashGifts;
  if (patch.enableOutfitBooking !== undefined) payload.enable_outfit_booking = patch.enableOutfitBooking;
  if (patch.enableRsvp !== undefined) payload.enable_rsvp = patch.enableRsvp;
  if (patch.enableWishes !== undefined) payload.enable_wishes = patch.enableWishes;
  if (patch.enableContacts !== undefined) payload.enable_contacts = patch.enableContacts;
  if (patch.planTier !== undefined) payload.plan_tier = patch.planTier;
  if (patch.guestCapacity !== undefined) payload.guest_capacity = patch.guestCapacity;
  if (patch.paymentStatus !== undefined) payload.payment_status = patch.paymentStatus;
  if (patch.isPublished !== undefined) payload.is_published = patch.isPublished;

  const { error } = await sb.from("events").update(payload).eq("id", eventId);
  if (error) {
    throw new Error(error.message || "Could not update event.");
  }

  if (Array.isArray(patch.schedule)) {
    await sb.from("event_schedule_items").delete().eq("event_id", eventId);
    if (patch.schedule.length > 0) {
      await sb.from("event_schedule_items").insert(
        patch.schedule.map((item, idx) => ({
          event_id: eventId,
          time_label: item.timeLabel,
          title: item.title,
          description: item.description,
          sort_order: idx + 1,
          is_hidden: Boolean(item.isHidden),
        }))
      );
    }
  }

  return sbGetEventBySlug(nextSlug);
}

export async function sbDeleteEventBySlug(slug: string): Promise<boolean | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const eventId = await resolveEventIdBySlug(slug);
  if (!eventId) return false;
  const { error } = await sb.from("events").delete().eq("id", eventId);
  return !error;
}

// ============================================================
// RSVPS, GIFTS, CASH GIFTS & OUTFITS
// ============================================================
export async function sbAddDua(
  slug: string,
  input: { guestName: string; message: string; isAnonymous: boolean }
): Promise<GuestDua | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const eventId = await resolveEventIdBySlug(slug);
  if (!eventId) return null;
  const { data, error } = await sb
    .from("event_duas")
    .insert({
      event_id: eventId,
      guest_name: input.guestName,
      message: input.message,
      is_anonymous: input.isAnonymous,
    })
    .select("*")
    .single();
  if (error || !data) throw new Error("Could not save your message. Please try again.");
  return mapDua(data as Row);
}

export async function sbAddRecitations(slug: string, prayerId: string, times: number): Promise<number | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const eventId = await resolveEventIdBySlug(slug);
  if (!eventId) return null;
  const { data, error } = await sb.rpc("add_recitations", { p_event: eventId, p_prayer: prayerId, p_times: times });
  return error || data === null ? null : Number(data);
}

export async function sbUpdateDua(
  slug: string,
  duaId: string,
  action: "ameen" | "hide" | "show" | "delete"
): Promise<GuestDua | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const eventId = await resolveEventIdBySlug(slug);
  if (!eventId) return null;
  const { data: row } = await sb
    .from("event_duas")
    .select("*")
    .eq("id", duaId)
    .eq("event_id", eventId)
    .maybeSingle();
  if (!row) return null;
  const current = mapDua(row as Row);
  if (action === "delete") {
    const { error } = await sb.from("event_duas").delete().eq("id", duaId).eq("event_id", eventId);
    return error ? null : current;
  }
  const change =
    action === "ameen"
      ? { ameen_count: current.ameenCount + 1 }
      : { is_hidden: action === "hide" };
  const { data, error } = await sb
    .from("event_duas")
    .update(change)
    .eq("id", duaId)
    .eq("event_id", eventId)
    .select("*")
    .single();
  return error || !data ? null : mapDua(data as Row);
}

export async function sbAddRsvp(
  slug: string,
  input: {
    guestName: string;
    guestEmail?: string;
    guestPhone: string;
    guestsCount: number;
    partySide: string;
    dietaryOrNote?: string;
    accessCode: string;
  }
): Promise<RsvpRecord | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const eventId = await resolveEventIdBySlug(slug);
  if (!eventId) return null;

  const newId = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const guestsCount = Math.max(1, Math.min(10, Number(input.guestsCount) || 1));

  const { error } = await sb.from("rsvps").insert({
    id: newId,
    event_id: eventId,
    guest_name: input.guestName.trim(),
    guest_email: input.guestEmail?.trim() || null,
    guest_phone: input.guestPhone.trim(),
    guests_count: guestsCount,
    party_side: input.partySide.trim() || "General Guest",
    dietary_or_note: input.dietaryOrNote?.trim() || null,
    access_code: input.accessCode,
    checked_in: false,
  });

  if (error) return null;
  return {
    id: newId,
    eventId,
    guestName: input.guestName.trim(),
    guestEmail: input.guestEmail?.trim(),
    guestPhone: input.guestPhone.trim(),
    guestsCount,
    partySide: input.partySide.trim() || "General Guest",
    dietaryOrNote: input.dietaryOrNote?.trim(),
    accessCode: input.accessCode,
    checkedIn: false,
    createdAt,
  };
}

export async function sbToggleRsvpCheckIn(
  slug: string,
  rsvpId: string
): Promise<RsvpRecord | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const eventId = await resolveEventIdBySlug(slug);
  if (!eventId) return null;

  const { data: current } = await sb
    .from("rsvps")
    .select("checked_in")
    .eq("id", rsvpId)
    .eq("event_id", eventId)
    .maybeSingle();
  if (!current) return null;

  const { data, error } = await sb
    .from("rsvps")
    .update({ checked_in: !current.checked_in })
    .eq("id", rsvpId)
    .eq("event_id", eventId)
    .select("*")
    .single();

  if (error || !data) return null;
  return mapRsvp(data as Row);
}

export async function sbAddWishlistGiftsBatch(
  slug: string,
  items: Array<{
    title: string;
    description: string;
    category: string;
    estimatedPriceNgn: number;
    imageUrl: string;
  }>
): Promise<GiftItem[] | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const eventId = await resolveEventIdBySlug(slug);
  if (!eventId) return null;
  if (items.length === 0) return [];

  const { count } = await sb
    .from("gift_items")
    .select("id", { count: "exact", head: true })
    .eq("event_id", eventId);
  const base = count || 0;

  const { data, error } = await sb
    .from("gift_items")
    .insert(
      items.map((item, idx) => ({
        event_id: eventId,
        title: item.title,
        description: item.description,
        category: item.category,
        estimated_price_ngn: Math.max(0, Math.round(item.estimatedPriceNgn)),
        image_url: item.imageUrl,
        store_url: null,
        quantity_needed: 1,
        quantity_pledged: 0,
        is_custom_guest_gift: false,
        sort_order: base + idx + 1,
      }))
    )
    .select("*");
  if (error || !data) return null;
  return (data as Row[]).map(mapGift);
}

export async function sbAddWishlistGift(
  slug: string,
  input: {
    title: string;
    description?: string;
    category?: string;
    estimatedPriceNgn: number;
    imageUrl: string;
    storeUrl?: string;
    quantityNeeded?: number;
  }
): Promise<GiftItem | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const eventId = await resolveEventIdBySlug(slug);
  if (!eventId) return null;

  const { data, error } = await sb
    .from("gift_items")
    .insert({
      event_id: eventId,
      title: input.title.trim(),
      description: input.description?.trim() || "",
      category: input.category?.trim() || "Wishlist",
      estimated_price_ngn: Math.max(0, Number(input.estimatedPriceNgn) || 0),
      image_url:
        input.imageUrl.trim() || "",
      store_url: input.storeUrl?.trim() || null,
      quantity_needed: Math.max(1, Number(input.quantityNeeded) || 1),
      quantity_pledged: 0,
      is_custom_guest_gift: false,
    })
    .select("*")
    .single();

  if (error || !data) return null;
  return mapGift(data as Row);
}

export async function sbDeleteWishlistGift(
  slug: string,
  giftId: string
): Promise<boolean | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const eventId = await resolveEventIdBySlug(slug);
  if (!eventId) return false;
  const { error } = await sb
    .from("gift_items")
    .delete()
    .eq("id", giftId)
    .eq("event_id", eventId);
  return !error;
}

export async function sbCreateGiftPledge(
  slug: string,
  input: {
    giftItemId?: string;
    pledgeType: "item" | "cash_value" | "custom_item";
    guestName: string;
    guestEmail?: string;
    guestPhone: string;
    amountNgn?: number;
    promisedDate?: string;
    isAnonymous?: boolean;
    customItemName?: string;
    customItemImageUrl?: string;
    note?: string;
    paymentStatus?: "pledged" | "paid";
    paystackReference?: string;
  }
): Promise<{ pledge: GiftPledge; customGift?: GiftItem } | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const eventId = await resolveEventIdBySlug(slug);
  if (!eventId) return null;

  let resolvedGiftId = input.giftItemId || null;
  let giftTitle = input.customItemName?.trim() || "Gift";
  let customGift: GiftItem | undefined;

  if (input.pledgeType === "custom_item") {
    const { data: createdGift } = await sb
      .from("gift_items")
      .insert({
        event_id: eventId,
        title: input.customItemName?.trim() || "Guest Gift",
        description: input.note?.trim() || "Added by a guest",
        category: "Guest Gift",
        estimated_price_ngn: Math.max(0, Number(input.amountNgn) || 0),
        image_url:
          input.customItemImageUrl?.trim() || "",
        quantity_needed: 1,
        quantity_pledged: 1,
        is_custom_guest_gift: true,
        submitted_by_name: input.isAnonymous
          ? "Anonymous Guest"
          : input.guestName.trim(),
      })
      .select("*")
      .single();
    if (createdGift) {
      customGift = mapGift(createdGift as Row);
      resolvedGiftId = customGift.id;
      giftTitle = customGift.title;
    }
  } else if (resolvedGiftId) {
    const { data: existingGift } = await sb
      .from("gift_items")
      .select("title, quantity_needed, quantity_pledged")
      .eq("id", resolvedGiftId)
      .eq("event_id", eventId)
      .maybeSingle();
    if (!existingGift) return null;
    giftTitle = String(existingGift.title);
    await sb
      .from("gift_items")
      .update({
        quantity_pledged: Math.min(
          Number(existingGift.quantity_needed) || 1,
          (Number(existingGift.quantity_pledged) || 0) + 1
        ),
      })
      .eq("id", resolvedGiftId);
  }

  const pledgeId = crypto.randomUUID();
  const { error } = await sb.from("gift_pledges").insert({
    id: pledgeId,
    event_id: eventId,
    gift_item_id: resolvedGiftId,
    pledge_type: input.pledgeType,
    guest_name: input.guestName.trim(),
    guest_email: input.guestEmail?.trim() || null,
    guest_phone: input.guestPhone.trim(),
    amount_ngn: Math.max(0, Number(input.amountNgn) || 0),
    promised_date: input.promisedDate || null,
    is_anonymous: Boolean(input.isAnonymous),
    custom_item_name: input.customItemName?.trim() || null,
    custom_item_image_url: input.customItemImageUrl?.trim() || null,
    note: input.note?.trim() || null,
    payment_status: input.paymentStatus || "pledged",
    paystack_reference: input.paystackReference || null,
  });

  if (error) return null;
  return {
    pledge: {
      id: pledgeId,
      eventId,
      giftItemId: resolvedGiftId || undefined,
      giftTitle,
      pledgeType: input.pledgeType,
      guestName: input.guestName.trim(),
      guestEmail: input.guestEmail?.trim(),
      guestPhone: input.guestPhone.trim(),
      amountNgn: Math.max(0, Number(input.amountNgn) || 0),
      promisedDate: input.promisedDate,
      isAnonymous: Boolean(input.isAnonymous),
      customItemName: input.customItemName?.trim(),
      customItemImageUrl: input.customItemImageUrl?.trim(),
      note: input.note?.trim(),
      paymentStatus: input.paymentStatus || "pledged",
      paystackReference: input.paystackReference,
      createdAt: new Date().toISOString(),
    },
    customGift,
  };
}

export async function sbCreateCashGift(
  slug: string,
  input: {
    guestName: string;
    guestEmail: string;
    guestPhone: string;
    amountNgn: number;
    giftMode: "instant_pay" | "pledge";
    promisedDate?: string;
    isAnonymous?: boolean;
    message?: string;
    paymentStatus?: "pending" | "pledged" | "paid";
    paystackReference?: string;
  }
): Promise<CashGift | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const eventId = await resolveEventIdBySlug(slug);
  if (!eventId) return null;

  const cashId = crypto.randomUUID();
  const amount = Math.max(100, Number(input.amountNgn) || 0);
  const status =
    input.paymentStatus || (input.giftMode === "instant_pay" ? "paid" : "pledged");

  const { error } = await sb.from("cash_gifts").insert({
    id: cashId,
    event_id: eventId,
    guest_name: input.guestName.trim(),
    guest_email: input.guestEmail.trim(),
    guest_phone: input.guestPhone.trim(),
    amount_ngn: amount,
    gift_mode: input.giftMode,
    promised_date: input.promisedDate || null,
    is_anonymous: Boolean(input.isAnonymous),
    message: input.message?.trim() || null,
    payment_status: status,
    paystack_reference: input.paystackReference || null,
  });

  if (error) return null;
  return {
    id: cashId,
    eventId,
    guestName: input.guestName.trim(),
    guestEmail: input.guestEmail.trim(),
    guestPhone: input.guestPhone.trim(),
    amountNgn: amount,
    giftMode: input.giftMode,
    promisedDate: input.promisedDate,
    isAnonymous: Boolean(input.isAnonymous),
    message: input.message?.trim(),
    paymentStatus: status,
    paystackReference: input.paystackReference,
    createdAt: new Date().toISOString(),
  };
}

export async function sbAddOutfitItem(
  slug: string,
  input: {
    name: string;
    description?: string;
    audienceTag?: string;
    priceNgn: number;
    imageUrl: string;
    availableSizes: string[];
    stockQuantity?: number;
    orderDeadline?: string;
  }
): Promise<OutfitItem | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const eventId = await resolveEventIdBySlug(slug);
  if (!eventId) return null;

  const { data, error } = await sb
    .from("outfit_items")
    .insert({
      event_id: eventId,
      name: input.name.trim(),
      description: input.description?.trim() || "",
      audience_tag: input.audienceTag?.trim() || "All Guests",
      price_ngn: Math.max(0, Number(input.priceNgn) || 0),
      image_url:
        input.imageUrl.trim() || "",
      available_sizes:
        input.availableSizes.length > 0 ? input.availableSizes : ["Standard"],
      stock_quantity: Math.max(1, Number(input.stockQuantity) || 50),
      sold_quantity: 0,
      order_deadline: input.orderDeadline || null,
    })
    .select("*")
    .single();

  if (error || !data) return null;
  return mapOutfit(data as Row);
}

export async function sbDeleteOutfitItem(
  slug: string,
  outfitId: string
): Promise<boolean | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const eventId = await resolveEventIdBySlug(slug);
  if (!eventId) return false;
  const { error } = await sb
    .from("outfit_items")
    .delete()
    .eq("id", outfitId)
    .eq("event_id", eventId);
  return !error;
}

export async function sbCreateOutfitOrder(
  slug: string,
  input: {
    outfitItemId: string;
    guestName: string;
    guestEmail: string;
    guestPhone: string;
    sizeOrOption: string;
    quantity: number;
    deliveryNote?: string;
    paymentStatus?: "pending" | "paid" | "delivered";
    paystackReference?: string;
  }
): Promise<OutfitOrder | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const eventId = await resolveEventIdBySlug(slug);
  if (!eventId) return null;

  const { data: outfit } = await sb
    .from("outfit_items")
    .select("id, name, price_ngn, sold_quantity")
    .eq("id", input.outfitItemId)
    .eq("event_id", eventId)
    .maybeSingle();
  if (!outfit) return null;

  const qty = Math.max(1, Math.min(20, Number(input.quantity) || 1));
  const total = (Number(outfit.price_ngn) || 0) * qty;
  const orderId = crypto.randomUUID();

  const { error } = await sb.from("outfit_orders").insert({
    id: orderId,
    event_id: eventId,
    outfit_item_id: outfit.id,
    guest_name: input.guestName.trim(),
    guest_email: input.guestEmail.trim(),
    guest_phone: input.guestPhone.trim(),
    size_or_option: input.sizeOrOption.trim(),
    quantity: qty,
    total_amount_ngn: total,
    delivery_note: input.deliveryNote?.trim() || null,
    payment_status: input.paymentStatus || "paid",
    paystack_reference: input.paystackReference || null,
  });

  if (error) return null;
  return {
    id: orderId,
    eventId,
    outfitItemId: String(outfit.id),
    outfitName: String(outfit.name),
    guestName: input.guestName.trim(),
    guestEmail: input.guestEmail.trim(),
    guestPhone: input.guestPhone.trim(),
    sizeOrOption: input.sizeOrOption.trim(),
    quantity: qty,
    totalAmountNgn: total,
    deliveryNote: input.deliveryNote?.trim(),
    paymentStatus: input.paymentStatus || "paid",
    paystackReference: input.paystackReference,
    createdAt: new Date().toISOString(),
  };
}

function mapPaymentTx(r: Row): PaymentTransactionRecord {
  return {
    id: String(r.id),
    reference: String(r.reference),
    kind: (r.kind as PaymentTransactionKind) || "event_checkout",
    status: (r.status as PaymentTransactionStatus) || "pending",
    expectedAmountNgn: Number(r.expected_amount_ngn) || 0,
    paidAmountNgn: r.paid_amount_ngn != null ? Number(r.paid_amount_ngn) : undefined,
    currency: String(r.currency || "NGN"),
    discountCode: r.discount_code ? String(r.discount_code) : undefined,
    discountAmountNgn:
      r.discount_amount_ngn != null ? Number(r.discount_amount_ngn) : undefined,
    hostUserId: r.host_user_id ? String(r.host_user_id) : undefined,
    customerEmail: String(r.customer_email || ""),
    eventSlug: r.event_slug ? String(r.event_slug) : undefined,
    payload:
      r.payload && typeof r.payload === "object"
        ? (r.payload as Record<string, unknown>)
        : {},
    paystackStatus: r.paystack_status ? String(r.paystack_status) : undefined,
    paystackTransactionId: r.paystack_transaction_id
      ? String(r.paystack_transaction_id)
      : undefined,
    verificationAttempts: Number(r.verification_attempts) || 0,
    lastError: r.last_error ? String(r.last_error) : undefined,
    fulfilledEntityId: r.fulfilled_entity_id ? String(r.fulfilled_entity_id) : undefined,
    fulfilledSlug: r.fulfilled_slug ? String(r.fulfilled_slug) : undefined,
    verifiedAt: r.verified_at ? String(r.verified_at) : undefined,
    fulfilledAt: r.fulfilled_at ? String(r.fulfilled_at) : undefined,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export async function sbCreatePaymentTransaction(input: {
  reference: string;
  kind: PaymentTransactionKind;
  expectedAmountNgn: number;
  hostUserId?: string;
  customerEmail: string;
  eventSlug?: string;
  discountCode?: string;
  discountAmountNgn?: number;
  payload: Record<string, unknown>;
}): Promise<PaymentTransactionRecord | null> {
  const sb = await getDbClient();
  if (!sb) return null;

  const row = {
    reference: input.reference,
    kind: input.kind,
    status: "pending",
    expected_amount_ngn: Math.max(0, Math.round(input.expectedAmountNgn)),
    currency: "NGN",
    host_user_id: input.hostUserId || null,
    customer_email: input.customerEmail,
    event_slug: input.eventSlug || null,
    discount_code: input.discountCode || null,
    discount_amount_ngn: Math.max(0, Math.round(input.discountAmountNgn || 0)),
    payload: input.payload || {},
  };

  const { data, error } = await sb
    .from("payment_transactions")
    .insert(row)
    .select("*")
    .maybeSingle();

  if (error) {
    if (error.code === "42501") return null;
    const insertedOnly = await sb.from("payment_transactions").insert(row);
    if (insertedOnly.error) return null;
    const now = new Date().toISOString();
    return {
      id: crypto.randomUUID(),
      reference: input.reference,
      kind: input.kind,
      status: "pending",
      expectedAmountNgn: row.expected_amount_ngn,
      currency: "NGN",
      discountCode: input.discountCode,
      discountAmountNgn: row.discount_amount_ngn,
      hostUserId: input.hostUserId,
      customerEmail: input.customerEmail,
      eventSlug: input.eventSlug,
      payload: input.payload || {},
      verificationAttempts: 0,
      createdAt: now,
      updatedAt: now,
    };
  }

  return data ? mapPaymentTx(data as Row) : null;
}

export async function sbGetPaymentTransactionByReference(
  reference: string
): Promise<PaymentTransactionRecord | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const { data, error } = await sb
    .from("payment_transactions")
    .select("*")
    .eq("reference", reference)
    .maybeSingle();
  if (error || !data) return null;
  return mapPaymentTx(data as Row);
}

export async function sbListPendingPaymentTransactionsForHost(
  hostUserId: string
): Promise<PaymentTransactionRecord[]> {
  const sb = await getDbClient();
  if (!sb) return [];
  const cutoff = new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString();
  const { data, error } = await sb
    .from("payment_transactions")
    .select("*")
    .eq("host_user_id", hostUserId)
    .eq("kind", "event_checkout")
    .in("status", ["pending", "verifying"])
    .gte("created_at", cutoff)
    .order("created_at", { ascending: false })
    .limit(10);
  if (error || !data) return [];
  return data.map((r) => mapPaymentTx(r as Row));
}

export async function sbUpdatePaymentTransaction(
  reference: string,
  patch: Partial<{
    status: PaymentTransactionStatus;
    paidAmountNgn: number;
    paystackStatus: string;
    paystackTransactionId: string;
    verificationAttempts: number;
    lastError: string | null;
    fulfilledEntityId: string;
    fulfilledSlug: string;
    verifiedAt: string;
    fulfilledAt: string;
  }>
): Promise<PaymentTransactionRecord | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.status !== undefined) payload.status = patch.status;
  if (patch.paidAmountNgn !== undefined) payload.paid_amount_ngn = patch.paidAmountNgn;
  if (patch.paystackStatus !== undefined) payload.paystack_status = patch.paystackStatus;
  if (patch.paystackTransactionId !== undefined) {
    payload.paystack_transaction_id = patch.paystackTransactionId;
  }
  if (patch.verificationAttempts !== undefined) {
    payload.verification_attempts = patch.verificationAttempts;
  }
  if (patch.lastError !== undefined) payload.last_error = patch.lastError;
  if (patch.fulfilledEntityId !== undefined) {
    payload.fulfilled_entity_id = patch.fulfilledEntityId;
  }
  if (patch.fulfilledSlug !== undefined) payload.fulfilled_slug = patch.fulfilledSlug;
  if (patch.verifiedAt !== undefined) payload.verified_at = patch.verifiedAt;
  if (patch.fulfilledAt !== undefined) payload.fulfilled_at = patch.fulfilledAt;

  const { data, error } = await sb
    .from("payment_transactions")
    .update(payload)
    .eq("reference", reference)
    .select("*")
    .maybeSingle();
  if (error || !data) return null;
  return mapPaymentTx(data as Row);
}

export async function sbMarkReferencePaid(reference: string): Promise<boolean | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const [c, p, o] = await Promise.all([
    sb
      .from("cash_gifts")
      .update({ payment_status: "paid" })
      .eq("paystack_reference", reference)
      .select("id"),
    sb
      .from("gift_pledges")
      .update({ payment_status: "paid" })
      .eq("paystack_reference", reference)
      .select("id"),
    sb
      .from("outfit_orders")
      .update({ payment_status: "paid" })
      .eq("paystack_reference", reference)
      .select("id"),
  ]);
  return Boolean(
    (c.data && c.data.length > 0) ||
      (p.data && p.data.length > 0) ||
      (o.data && o.data.length > 0)
  );
}

function mapDiscountCode(r: Row): DiscountCodeRecord {
  const plans = Array.isArray(r.applicable_plans)
    ? (r.applicable_plans as DiscountPlanTarget[])
    : ["all" as DiscountPlanTarget];
  return {
    id: String(r.id),
    code: String(r.code),
    description: String(r.description || ""),
    discountType: (r.discount_type as DiscountType) || "percentage",
    discountValue: Number(r.discount_value) || 0,
    applicablePlans: plans.length > 0 ? plans : ["all"],
    maxUses: r.max_uses != null ? Number(r.max_uses) : null,
    timesUsed: Number(r.times_used) || 0,
    expiresAt: r.expires_at ? String(r.expires_at) : null,
    isActive: Boolean(r.is_active),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at || r.created_at),
  };
}

export async function sbListDiscountCodes(): Promise<DiscountCodeRecord[] | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const { data, error } = await sb
    .from("discount_codes")
    .select("*")
    .order("created_at", { ascending: false });
  if (error || !data) return null;
  return data.map((r) => mapDiscountCode(r as Row));
}

export async function sbLookupDiscountCode(
  code: string
): Promise<DiscountCodeRecord | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const { data, error } = await sb.rpc("lookup_discount_code", {
    p_code: code.trim(),
  });
  if (error || !data) return null;
  const rows = Array.isArray(data) ? data : [data];
  if (rows.length === 0 || !rows[0]) return null;
  return mapDiscountCode(rows[0] as Row);
}

export async function sbCreateDiscountCode(input: {
  code: string;
  description?: string;
  discountType: DiscountType;
  discountValue: number;
  applicablePlans: DiscountPlanTarget[];
  maxUses?: number | null;
  expiresAt?: string | null;
  isActive?: boolean;
}): Promise<DiscountCodeRecord | null> {
  const sb = await getDbClient();
  if (!sb) return null;

  const { data, error } = await sb
    .from("discount_codes")
    .insert({
      code: input.code,
      description: input.description?.trim() || "",
      discount_type: input.discountType,
      discount_value: Math.round(input.discountValue),
      applicable_plans:
        input.applicablePlans.length > 0 ? input.applicablePlans : ["all"],
      max_uses: input.maxUses && input.maxUses > 0 ? Math.round(input.maxUses) : null,
      expires_at: input.expiresAt || null,
      is_active: input.isActive ?? true,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Could not save discount code.");
  }
  return mapDiscountCode(data as Row);
}

export async function sbUpdateDiscountCode(
  id: string,
  patch: Partial<{
    description: string;
    discountType: DiscountType;
    discountValue: number;
    applicablePlans: DiscountPlanTarget[];
    maxUses: number | null;
    expiresAt: string | null;
    isActive: boolean;
  }>
): Promise<DiscountCodeRecord | null> {
  const sb = await getDbClient();
  if (!sb) return null;

  const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.description !== undefined) payload.description = patch.description;
  if (patch.discountType !== undefined) payload.discount_type = patch.discountType;
  if (patch.discountValue !== undefined) {
    payload.discount_value = Math.round(patch.discountValue);
  }
  if (patch.applicablePlans !== undefined) {
    payload.applicable_plans = patch.applicablePlans;
  }
  if (patch.maxUses !== undefined) payload.max_uses = patch.maxUses;
  if (patch.expiresAt !== undefined) payload.expires_at = patch.expiresAt;
  if (patch.isActive !== undefined) payload.is_active = patch.isActive;

  const { data, error } = await sb
    .from("discount_codes")
    .update(payload)
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error || !data) return null;
  return mapDiscountCode(data as Row);
}

export async function sbDeleteDiscountCode(id: string): Promise<boolean | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const { error } = await sb.from("discount_codes").delete().eq("id", id);
  return !error;
}

export async function sbIncrementDiscountCodeUsage(code: string): Promise<boolean> {
  const sb = await getDbClient();
  if (!sb) return false;
  const { data, error } = await sb.rpc("increment_discount_code_usage", {
    p_code: code.trim(),
  });
  if (error) return false;
  return Boolean(data);
}

function mapAdminAccount(r: Row): AdminAccountRecord {
  return {
    id: String(r.id),
    userId: r.user_id ? String(r.user_id) : null,
    email: String(r.email),
    fullName: String(r.full_name || ""),
    roleLevel: r.role_level === "super_admin" ? "super_admin" : "admin",
    isDefault: Boolean(r.is_default),
    status: r.status === "revoked" ? "revoked" : "active",
    addedByEmail: r.added_by_email ? String(r.added_by_email) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at || r.created_at),
  };
}

export async function sbListAdminAccounts(): Promise<AdminAccountRecord[] | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const { data, error } = await sb
    .from("admin_accounts")
    .select("*")
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: true });
  if (error || !data) return null;
  return data.map((r) => mapAdminAccount(r as Row));
}

export async function sbAddOrPromoteAdmin(input: {
  email: string;
  fullName: string;
  password?: string;
  roleLevel?: AdminRoleLevel;
}): Promise<AdminAccountRecord> {
  const sb = await getDbClient();
  if (!sb) throw new Error("Supabase not configured.");
  const { data, error } = await sb.rpc("admin_add_or_promote_admin", {
    p_email: input.email.trim().toLowerCase(),
    p_full_name: input.fullName.trim(),
    p_password: input.password && input.password.trim() ? input.password : null,
    p_role_level: input.roleLevel === "super_admin" ? "super_admin" : "admin",
  });
  if (error || !data) {
    throw new Error(error?.message || "Could not add admin account.");
  }
  const rows = Array.isArray(data) ? data : [data];
  if (!rows[0]) throw new Error("Could not save admin account.");
  return mapAdminAccount(rows[0] as Row);
}

export async function sbSetAdminStatus(
  adminId: string,
  status: AdminAccountStatus
): Promise<AdminAccountRecord | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const { data, error } = await sb.rpc("admin_set_admin_status", {
    p_admin_id: adminId,
    p_status: status,
  });
  if (error) {
    throw new Error(error.message || "Could not update admin status.");
  }
  const rows = Array.isArray(data) ? data : [data];
  return rows[0] ? mapAdminAccount(rows[0] as Row) : null;
}

export async function sbRemoveAdmin(adminId: string): Promise<boolean> {
  const sb = await getDbClient();
  if (!sb) return false;
  const { data, error } = await sb.rpc("admin_remove_admin", {
    p_admin_id: adminId,
  });
  if (error) {
    throw new Error(error.message || "Could not remove admin account.");
  }
  return Boolean(data);
}

function mapStoryMusic(r: Row): StoryMusicTrack {
  const tags = Array.isArray(r.mood_tags)
    ? (r.mood_tags as string[]).map((t) => String(t))
    : [];
  return {
    id: String(r.id),
    title: String(r.title || ""),
    artist: String(r.artist || ""),
    category: String(r.category || "Wedding"),
    moodTags: tags,
    audioUrl: String(r.audio_url || ""),
    durationLabel: r.duration_label ? String(r.duration_label) : null,
    popularityRank: r.popularity_rank != null ? Number(r.popularity_rank) : null,
    isActive: r.is_active !== false,
    createdByEmail: r.created_by_email ? String(r.created_by_email) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at || r.created_at),
  };
}

export async function sbListStoryMusic(options?: {
  includeInactive?: boolean;
}): Promise<StoryMusicTrack[] | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  let query = sb
    .from("story_music")
    .select("*")
    .order("created_at", { ascending: false });
  if (!options?.includeInactive) {
    query = query.eq("is_active", true);
  }
  const { data, error } = await query;
  if (error || !data) return null;
  return data.map((r) => mapStoryMusic(r as Row));
}

export async function sbCreateStoryMusic(input: {
  title: string;
  artist?: string;
  category?: string;
  moodTags?: string[];
  audioUrl: string;
  durationLabel?: string | null;
  popularityRank?: number | null;
  isActive?: boolean;
  createdByEmail?: string | null;
}): Promise<StoryMusicTrack | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const { data, error } = await sb
    .from("story_music")
    .insert({
      title: input.title.trim(),
      artist: input.artist?.trim() || "",
      category: input.category?.trim() || "Wedding",
      mood_tags: input.moodTags || [],
      audio_url: input.audioUrl.trim(),
      duration_label: input.durationLabel?.trim() || null,
      popularity_rank: input.popularityRank ?? null,
      is_active: input.isActive ?? true,
      created_by_email: input.createdByEmail || null,
    })
    .select("*")
    .single();
  if (error || !data) {
    throw new Error(error?.message || "Could not save song to library.");
  }
  return mapStoryMusic(data as Row);
}

export async function sbUpdateStoryMusic(
  id: string,
  patch: Partial<{
    title: string;
    artist: string;
    category: string;
    moodTags: string[];
    audioUrl: string;
    durationLabel: string | null;
    popularityRank: number | null;
    isActive: boolean;
  }>
): Promise<StoryMusicTrack | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.title !== undefined) payload.title = patch.title.trim();
  if (patch.artist !== undefined) payload.artist = patch.artist.trim();
  if (patch.category !== undefined) payload.category = patch.category.trim();
  if (patch.moodTags !== undefined) payload.mood_tags = patch.moodTags;
  if (patch.audioUrl !== undefined) payload.audio_url = patch.audioUrl.trim();
  if (patch.durationLabel !== undefined) payload.duration_label = patch.durationLabel;
  if (patch.popularityRank !== undefined) payload.popularity_rank = patch.popularityRank;
  if (patch.isActive !== undefined) payload.is_active = patch.isActive;

  const { data, error } = await sb
    .from("story_music")
    .update(payload)
    .eq("id", id)
    .select("*")
    .maybeSingle();
  if (error || !data) return null;
  return mapStoryMusic(data as Row);
}

export async function sbDeleteStoryMusic(id: string): Promise<boolean | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const { error } = await sb.from("story_music").delete().eq("id", id);
  return !error;
}

export async function sbListEventCoordinators(
  slug: string
): Promise<EventCoordinator[] | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const eventId = await resolveEventIdBySlug(slug);
  if (!eventId) return null;
  const { data, error } = await sb
    .from("event_coordinators")
    .select("*")
    .eq("event_id", eventId)
    .order("created_at", { ascending: true });
  if (error || !data) return null;
  return data.map((r) => mapCoordinator(r as Row));
}

export async function sbAddEventCoordinator(
  slug: string,
  input: {
    email: string;
    fullName?: string;
    role?: string;
    addedByEmail?: string | null;
  }
): Promise<EventCoordinator | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const eventId = await resolveEventIdBySlug(slug);
  if (!eventId) return null;
  const cleanEmail = input.email.trim().toLowerCase();

  const { data: existing } = await sb
    .from("event_coordinators")
    .select("*")
    .eq("event_id", eventId)
    .ilike("email", cleanEmail)
    .limit(1)
    .maybeSingle();
  if (existing) {
    return mapCoordinator(existing as Row);
  }

  const { data, error } = await sb
    .from("event_coordinators")
    .insert({
      event_id: eventId,
      email: cleanEmail,
      full_name: input.fullName?.trim() || cleanEmail.split("@")[0],
      role: input.role?.trim() || "coordinator",
      added_by_email: input.addedByEmail || null,
    })
    .select("*")
    .single();
  if (error || !data) {
    throw new Error(error?.message || "Could not add coordinator.");
  }
  return mapCoordinator(data as Row);
}

export async function sbRemoveEventCoordinator(
  slug: string,
  coordinatorId: string
): Promise<boolean | null> {
  const sb = await getDbClient();
  if (!sb) return null;
  const eventId = await resolveEventIdBySlug(slug);
  if (!eventId) return null;
  const { error } = await sb
    .from("event_coordinators")
    .delete()
    .eq("id", coordinatorId)
    .eq("event_id", eventId);
  return !error;
}

export function generateUuidFallback(): string {
  return crypto.randomUUID();
}
