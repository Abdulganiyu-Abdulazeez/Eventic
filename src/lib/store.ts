import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { createSeedDatabase, type SeedDatabaseShape } from "./seed-data";
import { colourName, normalizeHex } from "./theme-engine";
import {
  generateVerificationCode,
  hashPassword,
  verifyPassword,
} from "./session";
import { isSupabaseDatabaseConfigured } from "./supabase/admin";
import {
  sbAddDua,
  sbAddRecitations,
  sbAddEventCoordinator,
  sbAddOrPromoteAdmin,
  sbAddOutfitItem,
  sbAddRsvp,
  sbAddWishlistGift,
  sbAddWishlistGiftsBatch,
  sbCreateCashGift,
  sbCreateDiscountCode,
  sbCreateEvent,
  sbCreateGiftPledge,
  sbCreateHost,
  sbCreateOutfitOrder,
  sbCreatePaymentTransaction,
  sbCreateStoryMusic,
  sbDeleteDiscountCode,
  sbDeleteEventBySlug,
  sbDeleteHost,
  sbDeleteOutfitItem,
  sbDeleteStoryMusic,
  sbDeleteWishlistGift,
  sbGetEventByPaystackReference,
  sbGetEventBySlug,
  sbGetPaymentTransactionByReference,
  sbGetPlatformSettings,
  sbIncrementDiscountCodeUsage,
  sbListAdminAccounts,
  sbListDiscountCodes,
  sbListEventCoordinators,
  sbListEvents,
  sbListHosts,
  sbListPendingPaymentTransactionsForHost,
  sbListStoryMusic,
  sbLookupDiscountCode,
  sbMarkReferencePaid,
  sbRemoveAdmin,
  sbRemoveEventCoordinator,
  sbSetAdminStatus,
  sbToggleRsvpCheckIn,
  sbUpdateDiscountCode,
  sbUpdateDua,
  sbUpdateEvent,
  sbUpdateHost,
  sbUpdatePaymentTransaction,
  sbUpdatePlatformSettings,
  sbUpdateStoryMusic,
} from "./supabase/repository";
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
  PlanTier,
  PlatformSettings,
  RsvpRecord,
  ScheduleItem,
  SessionUser,
  StoryMusicTrack,
  UserAccount,
} from "./types";
import { normalizeDiscountCode } from "./discounts";
import type { Tradition } from "./event-design";
import { pickDefaultTrack, type WeddingMusicStyle } from "./music";
import {
  getCatalogImageUrl,
  getCatalogItem,
  getDefaultGiftsForEventType,
} from "./gift-catalog";
import { isSafeSlug } from "./security";
import { buildAutoGoogleMapsDirectionsUrl } from "./maps";
import { getGuestCapacityForTier, getTierEntitlements, isValidUpgradeTarget } from "./plan-tiers";

const LOCAL_DB_PATH = path.join(process.cwd(), ".eventic-local-db.json");

function hydrateDatabase(raw: Partial<SeedDatabaseShape>): SeedDatabaseShape {
  const seed = createSeedDatabase();
  const events =
    Array.isArray(raw.events) && raw.events.length > 0
      ? raw.events.map((b) => ({
          ...b,
          event: {
            ...b.event,
            primaryColor: normalizeHex(
              b.event.primaryColor || b.event.colorSwatches?.[0]?.hex,
              "#AF390A"
            ),
            secondaryColor: normalizeHex(
              b.event.secondaryColor || b.event.colorSwatches?.[1]?.hex,
              "#C8A044"
            ),
          },
        }))
      : seed.events;

  const hosts = Array.isArray(raw.hosts) ? raw.hosts : seed.hosts;
  const users =
    Array.isArray(raw.users) && raw.users.length > 0 ? raw.users : seed.users;
  const settings: PlatformSettings = {
    ...seed.settings,
    ...(raw.settings || {}),
  };

  const paymentTransactions = Array.isArray(raw.paymentTransactions)
    ? raw.paymentTransactions
    : [];
  const discountCodes = Array.isArray(raw.discountCodes)
    ? raw.discountCodes
    : [];
  const adminAccounts =
    Array.isArray(raw.adminAccounts) && raw.adminAccounts.length > 0
      ? raw.adminAccounts
      : seed.adminAccounts || [];
  const storyMusic = Array.isArray(raw.storyMusic) ? raw.storyMusic : [];

  return {
    events,
    hosts,
    users,
    settings,
    paymentTransactions,
    discountCodes,
    adminAccounts,
    storyMusic,
  };
}

async function readLocalDb(): Promise<SeedDatabaseShape> {
  try {
    const raw = await fs.readFile(LOCAL_DB_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<SeedDatabaseShape>;
    return hydrateDatabase(parsed);
  } catch {
    const seeded = createSeedDatabase();
    await writeLocalDb(seeded);
    return seeded;
  }
}

async function writeLocalDb(db: SeedDatabaseShape): Promise<void> {
  await fs.writeFile(LOCAL_DB_PATH, JSON.stringify(db, null, 2), "utf8");
}

function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(6).toString("hex")}`;
}

const RESERVED_SLUGS = new Set([
  "admin",
  "api",
  "auth",
  "checkout",
  "dashboard",
  "e",
  "login",
  "logout",
  "register",
  "signup",
  "signin",
  "pricing",
  "settings",
  "uploads",
  "favicon.ico",
  "robots.txt",
  "sitemap.xml",
]);

export function slugifyEvent(input: string): string {
  const cleaned = input
    .replace(/^#+/, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);

  if (!cleaned) {
    return `event-${crypto.randomBytes(3).toString("hex")}`;
  }
  if (RESERVED_SLUGS.has(cleaned)) {
    return `${cleaned}-event`;
  }
  return cleaned;
}

export function slugifyHashtag(hashtag?: string, fallbackTitle?: string): string {
  const raw = (hashtag || "").replace(/^#+/, "").trim();
  if (raw) {
    const compact = raw
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48);
    if (compact) {
      return RESERVED_SLUGS.has(compact) ? `${compact}-event` : compact;
    }
  }
  return slugifyEvent(fallbackTitle || "event");
}

export function generateAccessCode(slug: string): string {
  const prefix =
    slug.replace(/[^a-z0-9]/gi, "").slice(0, 3).toUpperCase() || "EVT";
  const num = crypto.randomInt(1000, 9999);
  return `${prefix}-${num}`;
}

// ============================================================
// USER ACCOUNTS (EMAIL + PASSWORD VERIFICATION & GOOGLE AUTH)
// ============================================================
export async function registerEmailUser(input: {
  fullName: string;
  email: string;
  phone?: string;
  password: string;
}): Promise<{ user: UserAccount; verificationCode: string }> {
  const db = await readLocalDb();
  const normalizedEmail = input.email.trim().toLowerCase();
  const existing = db.users.find(
    (u) => u.email.toLowerCase() === normalizedEmail
  );

  if (existing && existing.emailVerified) {
    throw new Error("An account with this email already exists. Please sign in.");
  }

  const code = generateVerificationCode();

  if (existing) {
    existing.fullName = input.fullName.trim();
    existing.phone = input.phone?.trim() || existing.phone;
    existing.passwordHash = hashPassword(input.password);
    existing.verificationCode = code;
    await writeLocalDb(db);
    return { user: existing, verificationCode: code };
  }

  const newUser: UserAccount = {
    id: makeId("user"),
    fullName: input.fullName.trim(),
    email: normalizedEmail,
    phone: input.phone?.trim(),
    passwordHash: hashPassword(input.password),
    authProvider: "email",
    emailVerified: false,
    verificationCode: code,
    role: "host",
    createdAt: new Date().toISOString(),
  };

  db.users.unshift(newUser);
  // Also record in host signups table so admin can track every host signup
  if (!db.hosts.some((h) => h.email.toLowerCase() === normalizedEmail)) {
    db.hosts.unshift({
      id: newUser.id,
      fullName: newUser.fullName,
      email: normalizedEmail,
      phone: newUser.phone || "—",
      city: "Lagos",
      plannedEventType: "wedding",
      planTier: "royal",
      status: db.settings.requireHostApproval ? "pending" : "approved",
      authProvider: "email",
      emailVerified: false,
      notes: "Signed up with email & password",
      createdAt: newUser.createdAt,
    });
  }

  await writeLocalDb(db);
  return { user: newUser, verificationCode: code };
}

export async function verifyEmailUserCode(
  email: string,
  code: string
): Promise<SessionUser | null> {
  const db = await readLocalDb();
  const normalizedEmail = email.trim().toLowerCase();
  const user = db.users.find(
    (u) => u.email.toLowerCase() === normalizedEmail
  );
  if (!user) return null;
  if (user.verificationCode !== code.trim()) return null;

  user.emailVerified = true;
  user.verificationCode = undefined;

  const host = db.hosts.find((h) => h.email.toLowerCase() === normalizedEmail);
  if (host) {
    host.emailVerified = true;
  }

  await writeLocalDb(db);
  return {
    userId: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    emailVerified: true,
    authProvider: user.authProvider,
  };
}

export async function authenticateEmailUser(
  email: string,
  password: string
): Promise<
  | { status: "ok"; session: SessionUser }
  | { status: "unverified"; email: string; verificationCode: string }
  | { status: "invalid" }
> {
  const db = await readLocalDb();
  const normalizedEmail = email.trim().toLowerCase();
  const user = db.users.find(
    (u) => u.email.toLowerCase() === normalizedEmail
  );
  if (!user || !user.passwordHash) return { status: "invalid" };

  if (!verifyPassword(password, user.passwordHash)) {
    return { status: "invalid" };
  }

  if (!user.emailVerified) {
    const freshCode = user.verificationCode || generateVerificationCode();
    user.verificationCode = freshCode;
    await writeLocalDb(db);
    return { status: "unverified", email: user.email, verificationCode: freshCode };
  }

  return {
    status: "ok",
    session: {
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      emailVerified: true,
      authProvider: user.authProvider,
    },
  };
}

export async function requestPasswordResetOtp(
  email: string
): Promise<{ sent: boolean; devOtp?: string }> {
  const db = await readLocalDb();
  const normalizedEmail = email.trim().toLowerCase();
  const user = db.users.find(
    (u) => u.email.toLowerCase() === normalizedEmail
  );
  if (!user) {
    return { sent: true };
  }

  const otp = generateVerificationCode();
  user.passwordResetCode = otp;
  user.passwordResetExpiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  await writeLocalDb(db);
  return { sent: true, devOtp: otp };
}

export async function resetPasswordWithOtp(input: {
  email: string;
  code: string;
  newPassword: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (input.newPassword.length < 6) {
    return { ok: false, error: "New password must be at least 6 characters." };
  }
  const db = await readLocalDb();
  const normalizedEmail = input.email.trim().toLowerCase();
  const user = db.users.find(
    (u) => u.email.toLowerCase() === normalizedEmail
  );
  if (!user || !user.passwordResetCode) {
    return { ok: false, error: "Invalid or expired OTP code." };
  }
  if (
    user.passwordResetExpiresAt &&
    new Date(user.passwordResetExpiresAt).getTime() < Date.now()
  ) {
    return { ok: false, error: "This OTP has expired. Request a new code." };
  }
  if (user.passwordResetCode !== input.code.trim()) {
    return { ok: false, error: "Incorrect OTP code. Please check and try again." };
  }

  user.passwordHash = hashPassword(input.newPassword);
  user.passwordResetCode = undefined;
  user.passwordResetExpiresAt = undefined;
  user.emailVerified = true;
  await writeLocalDb(db);
  return { ok: true };
}

export async function signInOrCreateGoogleUser(input: {
  email: string;
  fullName: string;
}): Promise<SessionUser> {
  const db = await readLocalDb();
  const normalizedEmail = input.email.trim().toLowerCase();
  let user = db.users.find((u) => u.email.toLowerCase() === normalizedEmail);

  if (!user) {
    user = {
      id: makeId("user"),
      fullName: input.fullName.trim() || normalizedEmail.split("@")[0],
      email: normalizedEmail,
      authProvider: "google",
      emailVerified: true,
      role: "host",
      createdAt: new Date().toISOString(),
    };
    db.users.unshift(user);

    if (!db.hosts.some((h) => h.email.toLowerCase() === normalizedEmail)) {
      db.hosts.unshift({
        id: user.id,
        fullName: user.fullName,
        email: normalizedEmail,
        phone: "—",
        city: "Lagos",
        plannedEventType: "wedding",
        planTier: "royal",
        status: db.settings.requireHostApproval ? "pending" : "approved",
        authProvider: "google",
        emailVerified: true,
        notes: "Signed up with Google",
        createdAt: user.createdAt,
      });
    }
    await writeLocalDb(db);
  }

  return {
    userId: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    emailVerified: true,
    authProvider: "google",
  };
}

export async function listEventsForSession(
  session: SessionUser
): Promise<FullEventBundle[]> {
  const all = await listEvents();
  if (session.role === "admin") {
    return all;
  }
  const email = session.email.trim().toLowerCase();
  return all.filter((b) => {
    if (b.event.isDemo) return false;
    if (b.event.hostId === session.userId) return true;
    if (
      b.event.planTier === "grand" &&
      Array.isArray(b.event.coordinatorEmails) &&
      b.event.coordinatorEmails.some((e) => e.trim().toLowerCase() === email)
    ) {
      return true;
    }
    return false;
  });
}

// ============================================================
// PLATFORM SETTINGS & HOST SIGNUPS (ADMIN)
// ============================================================
export async function getPlatformSettings(): Promise<PlatformSettings> {
  if (isSupabaseDatabaseConfigured()) {
    const remote = await sbGetPlatformSettings();
    if (remote) return remote;
  }
  const db = await readLocalDb();
  return db.settings;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(obj).filter(([, value]) => value !== undefined)
  ) as Partial<T>;
}

export async function updatePlatformSettings(
  patch: Partial<PlatformSettings>
): Promise<PlatformSettings> {
  const cleanPatch = stripUndefined(patch);
  if (isSupabaseDatabaseConfigured()) {
    const remote = await sbUpdatePlatformSettings(cleanPatch);
    if (remote) return remote;
  }
  const db = await readLocalDb();
  db.settings = {
    ...db.settings,
    ...cleanPatch,
    defaultPrimaryColor: normalizeHex(
      cleanPatch.defaultPrimaryColor ?? db.settings.defaultPrimaryColor,
      "#AF390A"
    ),
    defaultSecondaryColor: normalizeHex(
      cleanPatch.defaultSecondaryColor ?? db.settings.defaultSecondaryColor,
      "#C8A044"
    ),
    updatedAt: new Date().toISOString(),
  };
  await writeLocalDb(db);
  return db.settings;
}

export async function listHostAccounts(): Promise<HostAccount[]> {
  if (isSupabaseDatabaseConfigured()) {
    const remote = await sbListHosts();
    if (remote) return remote;
  }
  const db = await readLocalDb();
  return db.hosts;
}

export async function createHostAccount(input: {
  fullName: string;
  email: string;
  phone: string;
  city?: string;
  plannedEventType?: EventRecord["eventType"];
  planTier?: EventRecord["planTier"];
  status?: HostSignupStatus;
  notes?: string;
}): Promise<HostAccount> {
  if (isSupabaseDatabaseConfigured()) {
    const remote = await sbCreateHost(input);
    if (remote) return remote;
  }
  const db = await readLocalDb();
  const normalizedEmail = input.email.trim().toLowerCase();
  const existing = db.hosts.find(
    (h) => h.email.toLowerCase() === normalizedEmail
  );
  if (existing) {
    existing.fullName = input.fullName.trim() || existing.fullName;
    existing.phone = input.phone.trim() || existing.phone;
    if (input.city) existing.city = input.city.trim();
    if (input.planTier) existing.planTier = input.planTier;
    if (input.status) existing.status = input.status;
    await writeLocalDb(db);
    return existing;
  }

  const host: HostAccount = {
    id: makeId("host"),
    fullName: input.fullName.trim(),
    email: normalizedEmail,
    phone: input.phone.trim() || "—",
    city: input.city?.trim() || "Lagos",
    plannedEventType: input.plannedEventType || "wedding",
    planTier: input.planTier || "royal",
    status:
      input.status ||
      (db.settings.requireHostApproval ? "pending" : "approved"),
    notes: input.notes?.trim(),
    createdAt: new Date().toISOString(),
  };

  db.hosts.unshift(host);
  await writeLocalDb(db);
  return host;
}

export async function updateHostAccount(
  hostId: string,
  patch: Partial<Pick<HostAccount, "status" | "planTier" | "notes" | "fullName" | "phone" | "city">>
): Promise<HostAccount | null> {
  const cleanPatch = stripUndefined(patch);
  if (isSupabaseDatabaseConfigured()) {
    const remote = await sbUpdateHost(hostId, cleanPatch);
    if (remote) return remote;
  }
  const db = await readLocalDb();
  const host = db.hosts.find((h) => h.id === hostId);
  if (!host) return null;

  Object.assign(host, cleanPatch);
  await writeLocalDb(db);
  return host;
}

export async function deleteHostAccount(hostId: string): Promise<boolean> {
  if (isSupabaseDatabaseConfigured()) {
    const remote = await sbDeleteHost(hostId);
    if (remote !== null) return remote;
  }
  const db = await readLocalDb();
  const before = db.hosts.length;
  db.hosts = db.hosts.filter((h) => h.id !== hostId);
  if (db.hosts.length === before) return false;
  await writeLocalDb(db);
  return true;
}

export async function deleteEventBySlug(slug: string): Promise<boolean> {
  if (isSupabaseDatabaseConfigured()) {
    const remote = await sbDeleteEventBySlug(slug);
    if (remote !== null) return remote;
  }
  const db = await readLocalDb();
  const before = db.events.length;
  db.events = db.events.filter(
    (b) => b.event.slug.toLowerCase() !== slug.toLowerCase()
  );
  if (db.events.length === before) return false;
  await writeLocalDb(db);
  return true;
}

// ============================================================
// EVENTS
// ============================================================
export async function listEvents(): Promise<FullEventBundle[]> {
  if (isSupabaseDatabaseConfigured()) {
    const remote = await sbListEvents();
    if (remote) return remote;
  }
  const db = await readLocalDb();
  return db.events;
}

export async function getEventBySlug(
  slug: string
): Promise<FullEventBundle | null> {
  let clean = "";
  try {
    clean = decodeURIComponent(slug).replace(/^#+/, "").trim();
  } catch {
    return null;
  }
  if (!clean || !isSafeSlug(clean)) return null;
  if (isSupabaseDatabaseConfigured()) {
    return sbGetEventBySlug(clean);
  }
  const db = await readLocalDb();
  const lower = clean.toLowerCase();
  return (
    db.events.find(
      (b) =>
        b.event.slug.toLowerCase() === lower ||
        b.event.hashtag.replace(/^#+/, "").toLowerCase() === lower
    ) ??
    db.events.find((b) => b.event.design?.oldSlugs?.includes(lower)) ??
    null
  );
}

export async function getEventByPaystackReference(
  reference: string
): Promise<FullEventBundle | null> {
  if (!reference) return null;
  if (isSupabaseDatabaseConfigured()) {
    return sbGetEventByPaystackReference(reference);
  }
  const db = await readLocalDb();
  return db.events.find((b) => b.event.paystackReference === reference) ?? null;
}

export async function createEvent(input: {
  title: string;
  subtitle?: string;
  celebrantNames: string;
  eventType: EventRecord["eventType"];
  slug?: string;
  hashtag?: string;
  eventDate: string;
  eventEndTime?: string;
  city: string;
  venueName: string;
  venueAddress: string;
  mapUrl?: string;
  publicTransportDirections?: string;
  dressCodeNote?: string;
  primaryColor?: string;
  secondaryColor?: string;
  primaryColorName?: string;
  secondaryColorName?: string;
  planTier: EventRecord["planTier"];
  guestCapacity?: number;
  hostId?: string;
  hostEmail?: string;
  hostPhone?: string;
  bankDetails?: EventRecord["bankDetails"];
  contacts?: EventRecord["contacts"];
  paystackReference?: string;
  discountCode?: string;
  discountAmountNgn?: number;
  /** Wedding music preference used to pick the default song */
  weddingMusicStyle?: WeddingMusicStyle;
  /** Muslim, Christian, mixed or general. Decides the shapes and words the site starts with. */
  tradition?: Tradition;
}): Promise<FullEventBundle> {
  // Check idempotency by Paystack reference first
  if (input.paystackReference) {
    const existing = await getEventByPaystackReference(input.paystackReference);
    if (existing) return existing;
  }

  const settings = await getPlatformSettings();

  // Play the most popular song this plan unlocks for this kind of event by default
  const musicLibrary = await listStoryMusic({ includeInactive: false }).catch(
    () => [] as StoryMusicTrack[]
  );
  const defaultTrack = pickDefaultTrack(
    musicLibrary,
    input.planTier,
    input.eventType,
    input.weddingMusicStyle
  );

  let candidateSlug = input.slug
    ? slugifyEvent(input.slug)
    : slugifyHashtag(input.hashtag, input.title);

  const primaryColor = normalizeHex(
    input.primaryColor,
    settings.defaultPrimaryColor
  );
  const secondaryColor = normalizeHex(
    input.secondaryColor,
    settings.defaultSecondaryColor
  );

  const rawHashtag = input.hashtag?.replace(/^#+/, "").trim();
  const hashtagClean = rawHashtag
    ? `#${rawHashtag.replace(/\s+/g, "")}`
    : `#${candidateSlug.replace(/-/g, "").toUpperCase().slice(0, 18)}`;

  const defaultSchedule = [
    {
      timeLabel: "11:00 AM",
      title: "Guest Arrival & Check-In",
      description: "Show your RSVP access code at the entrance.",
    },
    {
      timeLabel: "12:30 PM",
      title: "Main Ceremony",
      description: "Opening remarks, blessings, and ceremony.",
    },
    {
      timeLabel: "2:30 PM",
      title: "Dining & Music",
      description: "Dinner is served followed by photography and music.",
    },
  ];

  const baseEventFields = {
    slug: candidateSlug,
    hashtag: hashtagClean,
    eventType: input.eventType,
    title: input.title.trim(),
    subtitle:
      input.subtitle?.trim() ||
      (input.eventType === "wedding"
        ? "Wedding Ceremony & Reception"
        : input.eventType === "birthday"
        ? "Birthday Celebration"
        : "Celebration"),
    celebrantNames: input.celebrantNames.trim(),
    tagline: input.city.trim(),
    heroImageUrl: undefined,
    venueImageUrl: undefined,
    eventDate: input.eventDate,
    eventEndTime: input.eventEndTime || "6:00 PM",
    city: input.city.trim(),
    venueName: input.venueName.trim(),
    venueAddress: input.venueAddress.trim(),
    mapUrl:
      input.mapUrl?.trim() ||
      buildAutoGoogleMapsDirectionsUrl(
        input.venueName,
        input.venueAddress,
        input.city
      ),
    publicTransportDirections:
      input.publicTransportDirections?.trim() ||
      "Use the Google Maps link for turn-by-turn directions to the venue.",
    dressCodeTitle: "Colour Code & Attire",
    dressCodeNote:
      input.dressCodeNote?.trim() ||
      "Wear our event colours or book the official event outfit below.",
    primaryColor,
    secondaryColor,
    colorSwatches: [
      {
        label: input.eventType === "wedding" ? "Bride's Family" : "Primary Colour",
        colorName: input.primaryColorName?.trim() || colourName(primaryColor),
        hex: primaryColor,
      },
      {
        label: input.eventType === "wedding" ? "Groom's Family" : "Second Colour",
        colorName: input.secondaryColorName?.trim() || colourName(secondaryColor),
        hex: secondaryColor,
      },
    ],
    prayerOrQuote: {
      eyebrow: "Welcome",
      // Empty: the page speaks for itself before, on and after the day
      text: "",
      source: input.celebrantNames.trim(),
    },
    bankDetails: input.bankDetails || {
      bankName: "",
      accountName: input.celebrantNames.trim(),
      accountNumber: "",
    },
    contacts: input.contacts?.length
      ? input.contacts
      : [
          {
            side: "Enquiries",
            name: "Event Coordinator",
            phone: input.hostPhone?.trim() || "+234 800 000 0000",
            role: "RSVP & Outfits",
          },
        ],
    rsvpDeadline: input.eventDate.slice(0, 10),
    guestCapacity:
      input.guestCapacity ||
      (input.planTier === "celebration"
        ? 250
        : input.planTier === "royal"
        ? 1000
        : 5000),
    enableWelcomeCurtain:
      input.planTier !== "celebration" && input.eventType === "wedding",
    enableDirections: true,
    enableSchedule: true,
    enableDressCode: true,
    enableGifts: true,
    enableCustomGifts: true,
    enableCashGifts: true,
    enableOutfitBooking: input.planTier === "grand",
    enableRsvp: true,
    enableWishes: true,
    enableContacts: true,
    planTier: input.planTier,
    audioUrl: defaultTrack?.audioUrl,
    paymentStatus: "paid" as const,
    paystackReference: input.paystackReference,
    discountCode: input.discountCode,
    discountAmountNgn: input.discountAmountNgn,
    isPublished: !settings.requireHostApproval,
    design: input.tradition ? { tradition: input.tradition } : undefined,
  };

  // Production Supabase path: keep auth.uid() intact and NEVER touch local filesystem
  if (isSupabaseDatabaseConfigured()) {
    if (!input.hostId) {
      throw new Error("Authenticated host account is required to create an event.");
    }
    const remote = await sbCreateEvent({
      ...baseEventFields,
      hostId: input.hostId,
      defaultSchedule,
    });
    if (!remote) {
      throw new Error("Could not create event in Supabase database.");
    }
    // Pre-fill the wishlist with recommended gifts for this event type (only on first creation)
    if (remote.gifts.length === 0) {
      const defaults = await addCatalogGifts(
        remote.event.slug,
        getDefaultGiftsForEventType(input.eventType).map((g) => g.id)
      ).catch(() => []);
      return { ...remote, gifts: defaults };
    }
    return remote;
  }

  // Local JSON store path (dev only)
  const db = await readLocalDb();
  if (db.events.some((b) => b.event.slug === candidateSlug)) {
    candidateSlug = `${candidateSlug}-${crypto.randomBytes(2).toString("hex")}`;
  }

  const resolvedHostId = input.hostId || "host-amara";
  if (input.hostEmail?.trim()) {
    const emailLower = input.hostEmail.trim().toLowerCase();
    const existingHost = db.hosts.find((h) => h.email.toLowerCase() === emailLower);
    if (!existingHost) {
      db.hosts.unshift({
        id: resolvedHostId,
        fullName: input.celebrantNames.trim(),
        email: emailLower,
        phone: input.hostPhone?.trim() || "—",
        city: input.city.trim(),
        plannedEventType: input.eventType,
        planTier: input.planTier,
        status: db.settings.requireHostApproval ? "pending" : "approved",
        emailVerified: true,
        notes: input.paystackReference
          ? `Paid (${input.paystackReference})`
          : "Created from Host Dashboard",
        createdAt: new Date().toISOString(),
      });
    }
  }

  const eventId = makeId("ev");
  const newEvent: EventRecord = {
    id: eventId,
    hostId: resolvedHostId,
    ...baseEventFields,
    slug: candidateSlug,
    createdAt: new Date().toISOString(),
  };

  const bundle: FullEventBundle = {
    event: newEvent,
    schedule: defaultSchedule.map((s, idx) => ({
      id: makeId("sch"),
      eventId,
      timeLabel: s.timeLabel,
      title: s.title,
      description: s.description,
      sortOrder: idx + 1,
    })),
    gifts: getDefaultGiftsForEventType(input.eventType).map((g, idx) => ({
      id: makeId("gift"),
      eventId,
      title: g.title,
      description: g.description,
      category: g.category,
      estimatedPriceNgn: g.estimatedPriceNgn,
      imageUrl: getCatalogImageUrl(g),
      quantityNeeded: 1,
      quantityPledged: 0,
      isCustomGuestGift: false,
      sortOrder: idx + 1,
      createdAt: new Date().toISOString(),
    })),
    pledges: [],
    cashGifts: [],
    outfits: [],
    outfitOrders: [],
    rsvps: [],
  };

  db.events.unshift(bundle);
  await writeLocalDb(db);
  return bundle;
}

export async function updateEvent(
  slug: string,
  patch: Partial<EventRecord> & { schedule?: ScheduleItem[] }
): Promise<FullEventBundle | null> {
  const cleanedPatch = stripUndefined(patch);

  // If the host changed the hashtag, normalize it and derive the new live URL slug
  // so saving switches the website URL to /<new-hashtag> and retires the old URL.
  if (typeof cleanedPatch.hashtag === "string" && cleanedPatch.hashtag.trim()) {
    const rawHash = cleanedPatch.hashtag.replace(/^#+/, "").trim();
    if (rawHash) {
      cleanedPatch.hashtag = `#${rawHash.replace(/\s+/g, "")}`;
      cleanedPatch.slug = slugifyHashtag(
        cleanedPatch.hashtag,
        cleanedPatch.title || slug
      );
    }
  } else if (typeof cleanedPatch.slug === "string" && cleanedPatch.slug.trim()) {
    cleanedPatch.slug = slugifyEvent(cleanedPatch.slug);
  }

  if (isSupabaseDatabaseConfigured()) {
    const remote = await sbUpdateEvent(slug, cleanedPatch);
    if (remote) return remote;
  }
  const db = await readLocalDb();
  const idx = db.events.findIndex(
    (b) => b.event.slug.toLowerCase() === slug.toLowerCase()
  );
  if (idx === -1) return null;

  const { schedule, ...eventPatch } = cleanedPatch;
  const current = db.events[idx].event;

  let nextSlug = current.slug;
  if (eventPatch.slug && eventPatch.slug.toLowerCase() !== current.slug.toLowerCase()) {
    const collision = db.events.some(
      (b, i) => i !== idx && b.event.slug.toLowerCase() === eventPatch.slug!.toLowerCase()
    );
    if (collision) {
      throw new Error(
        `The hashtag link /${eventPatch.slug} is already used by another event. Choose a different hashtag.`
      );
    }
    nextSlug = eventPatch.slug;
  }

  const nextPrimary = eventPatch.primaryColor
    ? normalizeHex(eventPatch.primaryColor, current.primaryColor)
    : current.primaryColor;
  const nextSecondary = eventPatch.secondaryColor
    ? normalizeHex(eventPatch.secondaryColor, current.secondaryColor)
    : current.secondaryColor;

  let nextSwatches = eventPatch.colorSwatches ?? current.colorSwatches;
  if (
    !eventPatch.colorSwatches &&
    (eventPatch.primaryColor || eventPatch.secondaryColor) &&
    nextSwatches.length >= 2
  ) {
    nextSwatches = [
      { ...nextSwatches[0], hex: nextPrimary },
      { ...nextSwatches[1], hex: nextSecondary },
      ...nextSwatches.slice(2),
    ];
  }

  db.events[idx].event = {
    ...current,
    ...eventPatch,
    primaryColor: nextPrimary,
    secondaryColor: nextSecondary,
    colorSwatches: nextSwatches,
    id: current.id,
    slug: nextSlug,
  };

  if (Array.isArray(schedule)) {
    db.events[idx].schedule = schedule.map((item, i) => ({
      ...item,
      id: item.id || makeId("sch"),
      eventId: current.id,
      sortOrder: i + 1,
    }));
  }

  await writeLocalDb(db);
  return db.events[idx];
}

export async function addDua(
  slug: string,
  input: { guestName: string; message: string; isAnonymous: boolean }
): Promise<GuestDua | null> {
  if (isSupabaseDatabaseConfigured()) {
    const remote = await sbAddDua(slug, input);
    if (remote) return remote;
  }
  const db = await readLocalDb();
  const bundle = db.events.find((b) => b.event.slug.toLowerCase() === slug.toLowerCase());
  if (!bundle) return null;
  const dua: GuestDua = {
    id: makeId("dua"),
    eventId: bundle.event.id,
    ...input,
    isHidden: false,
    ameenCount: 0,
    createdAt: new Date().toISOString(),
  };
  bundle.duas = [dua, ...(bundle.duas ?? [])];
  await writeLocalDb(db);
  return dua;
}

/** Returns the new total, or null when it could not be counted. */
export async function addRecitations(slug: string, prayerId: string, times: number): Promise<number | null> {
  if (isSupabaseDatabaseConfigured()) return sbAddRecitations(slug, prayerId, times);
  const db = await readLocalDb();
  const bundle = db.events.find((b) => b.event.slug.toLowerCase() === slug.toLowerCase());
  if (!bundle) return null;
  const total = (bundle.recitations?.[prayerId] ?? 0) + times;
  bundle.recitations = { ...bundle.recitations, [prayerId]: total };
  await writeLocalDb(db);
  return total;
}

export async function updateDua(
  slug: string,
  duaId: string,
  action: "ameen" | "hide" | "show" | "delete"
): Promise<GuestDua | null> {
  if (isSupabaseDatabaseConfigured()) {
    const remote = await sbUpdateDua(slug, duaId, action);
    if (remote) return remote;
  }
  const db = await readLocalDb();
  const bundle = db.events.find((b) => b.event.slug.toLowerCase() === slug.toLowerCase());
  const target = bundle?.duas?.find((d) => d.id === duaId);
  if (!bundle || !target) return null;
  if (action === "delete") bundle.duas = bundle.duas?.filter((d) => d.id !== duaId);
  else if (action === "ameen") target.ameenCount += 1;
  else target.isHidden = action === "hide";
  await writeLocalDb(db);
  return target;
}

export async function addRsvp(
  slug: string,
  input: {
    guestName: string;
    guestEmail?: string;
    guestPhone: string;
    guestsCount: number;
    partySide: string;
    dietaryOrNote?: string;
  }
): Promise<RsvpRecord | null> {
  if (isSupabaseDatabaseConfigured()) {
    const remote = await sbAddRsvp(slug, {
      ...input,
      accessCode: generateAccessCode(slug),
    });
    if (remote) return remote;
  }
  const db = await readLocalDb();
  const bundle = db.events.find(
    (b) => b.event.slug.toLowerCase() === slug.toLowerCase()
  );
  if (!bundle) return null;

  const rsvp: RsvpRecord = {
    id: makeId("rsvp"),
    eventId: bundle.event.id,
    guestName: input.guestName.trim(),
    guestEmail: input.guestEmail?.trim(),
    guestPhone: input.guestPhone.trim(),
    guestsCount: Math.max(1, Math.min(10, Number(input.guestsCount) || 1)),
    partySide: input.partySide.trim() || "General Guest",
    dietaryOrNote: input.dietaryOrNote?.trim(),
    accessCode: generateAccessCode(bundle.event.slug),
    checkedIn: false,
    createdAt: new Date().toISOString(),
  };

  bundle.rsvps.unshift(rsvp);
  await writeLocalDb(db);
  return rsvp;
}

export async function toggleRsvpCheckIn(
  slug: string,
  rsvpId: string
): Promise<RsvpRecord | null> {
  if (isSupabaseDatabaseConfigured()) {
    const remote = await sbToggleRsvpCheckIn(slug, rsvpId);
    if (remote) return remote;
  }
  const db = await readLocalDb();
  const bundle = db.events.find(
    (b) => b.event.slug.toLowerCase() === slug.toLowerCase()
  );
  if (!bundle) return null;

  const target = bundle.rsvps.find((r) => r.id === rsvpId);
  if (!target) return null;

  target.checkedIn = !target.checkedIn;
  await writeLocalDb(db);
  return target;
}

export async function addWishlistGift(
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
  if (isSupabaseDatabaseConfigured()) {
    const remote = await sbAddWishlistGift(slug, input);
    if (remote) return remote;
  }
  const db = await readLocalDb();
  const bundle = db.events.find(
    (b) => b.event.slug.toLowerCase() === slug.toLowerCase()
  );
  if (!bundle) return null;

  const item: GiftItem = {
    id: makeId("gift"),
    eventId: bundle.event.id,
    title: input.title.trim(),
    description: input.description?.trim() || "",
    category: input.category?.trim() || "Wishlist",
    estimatedPriceNgn: Math.max(0, Number(input.estimatedPriceNgn) || 0),
    imageUrl:
      input.imageUrl.trim() || "",
    storeUrl: input.storeUrl?.trim(),
    quantityNeeded: Math.max(1, Number(input.quantityNeeded) || 1),
    quantityPledged: 0,
    isCustomGuestGift: false,
    sortOrder: bundle.gifts.length + 1,
    createdAt: new Date().toISOString(),
  };

  bundle.gifts.push(item);
  await writeLocalDb(db);
  return item;
}

/**
 * Adds gifts from the Eventic catalog (with built-in artwork) to an event's wishlist.
 * Items whose title already exists on the wishlist are skipped.
 */
export async function addCatalogGifts(
  slug: string,
  catalogIds: string[]
): Promise<GiftItem[]> {
  const bundle = await getEventBySlug(slug);
  if (!bundle) return [];
  const existingTitles = new Set(bundle.gifts.map((g) => g.title.trim().toLowerCase()));
  const items = Array.from(new Set(catalogIds))
    .map((id) => getCatalogItem(id))
    .filter((g): g is NonNullable<typeof g> => Boolean(g))
    .filter((g) => !existingTitles.has(g.title.toLowerCase()))
    .map((g) => ({
      title: g.title,
      description: g.description,
      category: g.category,
      estimatedPriceNgn: g.estimatedPriceNgn,
      imageUrl: getCatalogImageUrl(g),
    }));
  if (items.length === 0) return [];

  if (isSupabaseDatabaseConfigured()) {
    const remote = await sbAddWishlistGiftsBatch(bundle.event.slug, items);
    if (remote) return remote;
  }

  const db = await readLocalDb();
  const local = db.events.find(
    (b) => b.event.slug.toLowerCase() === bundle.event.slug.toLowerCase()
  );
  if (!local) return [];
  const added: GiftItem[] = items.map((item, idx) => ({
    id: makeId("gift"),
    eventId: local.event.id,
    title: item.title,
    description: item.description,
    category: item.category,
    estimatedPriceNgn: item.estimatedPriceNgn,
    imageUrl: item.imageUrl,
    quantityNeeded: 1,
    quantityPledged: 0,
    isCustomGuestGift: false,
    sortOrder: local.gifts.length + idx + 1,
    createdAt: new Date().toISOString(),
  }));
  local.gifts.push(...added);
  await writeLocalDb(db);
  return added;
}

export async function deleteWishlistGift(
  slug: string,
  giftId: string
): Promise<boolean> {
  if (isSupabaseDatabaseConfigured()) {
    const remote = await sbDeleteWishlistGift(slug, giftId);
    if (remote !== null) return remote;
  }
  const db = await readLocalDb();
  const bundle = db.events.find(
    (b) => b.event.slug.toLowerCase() === slug.toLowerCase()
  );
  if (!bundle) return false;

  const before = bundle.gifts.length;
  bundle.gifts = bundle.gifts.filter((g) => g.id !== giftId);
  if (bundle.gifts.length === before) return false;

  await writeLocalDb(db);
  return true;
}

export async function createGiftPledge(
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
  if (isSupabaseDatabaseConfigured()) {
    const remote = await sbCreateGiftPledge(slug, input);
    if (remote) return remote;
  }
  const db = await readLocalDb();
  const bundle = db.events.find(
    (b) => b.event.slug.toLowerCase() === slug.toLowerCase()
  );
  if (!bundle) return null;

  let giftTitle = input.customItemName?.trim() || "Gift";
  let resolvedGiftId = input.giftItemId;
  let customGift: GiftItem | undefined;

  if (input.pledgeType === "custom_item") {
    const newCustom: GiftItem = {
      id: makeId("gift-custom"),
      eventId: bundle.event.id,
      title: input.customItemName?.trim() || "Guest Gift",
      description: input.note?.trim() || "Added by a guest",
      category: "Guest Gift",
      estimatedPriceNgn: Math.max(0, Number(input.amountNgn) || 0),
      imageUrl:
        input.customItemImageUrl?.trim() || "",
      quantityNeeded: 1,
      quantityPledged: 1,
      isCustomGuestGift: true,
      submittedByName: input.isAnonymous
        ? "Anonymous Guest"
        : input.guestName.trim(),
      sortOrder: bundle.gifts.length + 1,
      createdAt: new Date().toISOString(),
    };
    bundle.gifts.unshift(newCustom);
    resolvedGiftId = newCustom.id;
    giftTitle = newCustom.title;
    customGift = newCustom;
  } else if (input.giftItemId) {
    const gift = bundle.gifts.find((g) => g.id === input.giftItemId);
    if (!gift) return null;
    gift.quantityPledged = Math.min(gift.quantityNeeded, gift.quantityPledged + 1);
    giftTitle = gift.title;
  }

  const pledge: GiftPledge = {
    id: makeId("pl"),
    eventId: bundle.event.id,
    giftItemId: resolvedGiftId,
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
  };

  bundle.pledges.unshift(pledge);
  await writeLocalDb(db);
  return { pledge, customGift };
}

export async function createCashGift(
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
  if (isSupabaseDatabaseConfigured()) {
    const remote = await sbCreateCashGift(slug, input);
    if (remote) return remote;
  }
  const db = await readLocalDb();
  const bundle = db.events.find(
    (b) => b.event.slug.toLowerCase() === slug.toLowerCase()
  );
  if (!bundle) return null;

  const cashGift: CashGift = {
    id: makeId("cg"),
    eventId: bundle.event.id,
    guestName: input.guestName.trim(),
    guestEmail: input.guestEmail.trim(),
    guestPhone: input.guestPhone.trim(),
    amountNgn: Math.max(100, Number(input.amountNgn) || 0),
    giftMode: input.giftMode,
    promisedDate: input.promisedDate,
    isAnonymous: Boolean(input.isAnonymous),
    message: input.message?.trim(),
    paymentStatus:
      input.paymentStatus ||
      (input.giftMode === "instant_pay" ? "paid" : "pledged"),
    paystackReference: input.paystackReference,
    createdAt: new Date().toISOString(),
  };

  bundle.cashGifts.unshift(cashGift);
  await writeLocalDb(db);
  return cashGift;
}

export async function addOutfitItem(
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
  if (isSupabaseDatabaseConfigured()) {
    const remote = await sbAddOutfitItem(slug, input);
    if (remote) return remote;
  }
  const db = await readLocalDb();
  const bundle = db.events.find(
    (b) => b.event.slug.toLowerCase() === slug.toLowerCase()
  );
  if (!bundle) return null;

  const outfit: OutfitItem = {
    id: makeId("out"),
    eventId: bundle.event.id,
    name: input.name.trim(),
    description: input.description?.trim() || "",
    audienceTag: input.audienceTag?.trim() || "All Guests",
    priceNgn: Math.max(0, Number(input.priceNgn) || 0),
    imageUrl:
      input.imageUrl.trim() || "",
    availableSizes:
      input.availableSizes.length > 0 ? input.availableSizes : ["Standard"],
    stockQuantity: Math.max(1, Number(input.stockQuantity) || 50),
    soldQuantity: 0,
    orderDeadline: input.orderDeadline,
  };

  bundle.outfits.push(outfit);
  await writeLocalDb(db);
  return outfit;
}

export async function deleteOutfitItem(
  slug: string,
  outfitId: string
): Promise<boolean> {
  if (isSupabaseDatabaseConfigured()) {
    const remote = await sbDeleteOutfitItem(slug, outfitId);
    if (remote !== null) return remote;
  }
  const db = await readLocalDb();
  const bundle = db.events.find(
    (b) => b.event.slug.toLowerCase() === slug.toLowerCase()
  );
  if (!bundle) return false;

  const before = bundle.outfits.length;
  bundle.outfits = bundle.outfits.filter((o) => o.id !== outfitId);
  if (bundle.outfits.length === before) return false;

  await writeLocalDb(db);
  return true;
}

export async function createOutfitOrder(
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
  if (isSupabaseDatabaseConfigured()) {
    const remote = await sbCreateOutfitOrder(slug, input);
    if (remote) return remote;
  }
  const db = await readLocalDb();
  const bundle = db.events.find(
    (b) => b.event.slug.toLowerCase() === slug.toLowerCase()
  );
  if (!bundle) return null;

  const outfit = bundle.outfits.find((o) => o.id === input.outfitItemId);
  if (!outfit) return null;

  const qty = Math.max(1, Math.min(20, Number(input.quantity) || 1));
  outfit.soldQuantity += qty;

  const order: OutfitOrder = {
    id: makeId("ord"),
    eventId: bundle.event.id,
    outfitItemId: outfit.id,
    outfitName: outfit.name,
    guestName: input.guestName.trim(),
    guestEmail: input.guestEmail.trim(),
    guestPhone: input.guestPhone.trim(),
    sizeOrOption: input.sizeOrOption.trim(),
    quantity: qty,
    totalAmountNgn: outfit.priceNgn * qty,
    deliveryNote: input.deliveryNote?.trim(),
    paymentStatus: input.paymentStatus || "paid",
    paystackReference: input.paystackReference,
    createdAt: new Date().toISOString(),
  };

  bundle.outfitOrders.unshift(order);
  await writeLocalDb(db);
  return order;
}

export async function createPaymentTransaction(input: {
  reference: string;
  kind: PaymentTransactionKind;
  expectedAmountNgn: number;
  hostUserId?: string;
  customerEmail: string;
  eventSlug?: string;
  discountCode?: string;
  discountAmountNgn?: number;
  payload: Record<string, unknown>;
}): Promise<PaymentTransactionRecord> {
  if (isSupabaseDatabaseConfigured()) {
    const remote = await sbCreatePaymentTransaction(input);
    if (remote) return remote;
  }
  const db = await readLocalDb();
  const now = new Date().toISOString();
  const tx: PaymentTransactionRecord = {
    id: makeId("ptx"),
    reference: input.reference,
    kind: input.kind,
    status: "pending",
    expectedAmountNgn: Math.max(0, Math.round(input.expectedAmountNgn)),
    currency: "NGN",
    discountCode: input.discountCode,
    discountAmountNgn: input.discountAmountNgn,
    hostUserId: input.hostUserId,
    customerEmail: input.customerEmail,
    eventSlug: input.eventSlug,
    payload: input.payload || {},
    verificationAttempts: 0,
    createdAt: now,
    updatedAt: now,
  };
  db.paymentTransactions = [tx, ...(db.paymentTransactions || [])];
  await writeLocalDb(db);
  return tx;
}

export async function getPaymentTransactionByReference(
  reference: string
): Promise<PaymentTransactionRecord | null> {
  if (!reference) return null;
  if (isSupabaseDatabaseConfigured()) {
    return sbGetPaymentTransactionByReference(reference);
  }
  const db = await readLocalDb();
  return (db.paymentTransactions || []).find((t) => t.reference === reference) ?? null;
}

export async function listPendingPaymentTransactionsForHost(
  hostUserId: string
): Promise<PaymentTransactionRecord[]> {
  if (!hostUserId) return [];
  if (isSupabaseDatabaseConfigured()) {
    return sbListPendingPaymentTransactionsForHost(hostUserId);
  }
  const db = await readLocalDb();
  const cutoff = Date.now() - 72 * 60 * 60 * 1000;
  return (db.paymentTransactions || []).filter(
    (t) =>
      t.hostUserId === hostUserId &&
      t.kind === "event_checkout" &&
      (t.status === "pending" || t.status === "verifying") &&
      new Date(t.createdAt).getTime() >= cutoff
  );
}

export async function updatePaymentTransaction(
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
  if (isSupabaseDatabaseConfigured()) {
    return sbUpdatePaymentTransaction(reference, patch);
  }
  const db = await readLocalDb();
  const list = db.paymentTransactions || [];
  const tx = list.find((t) => t.reference === reference);
  if (!tx) return null;
  if (patch.status !== undefined) tx.status = patch.status;
  if (patch.paidAmountNgn !== undefined) tx.paidAmountNgn = patch.paidAmountNgn;
  if (patch.paystackStatus !== undefined) tx.paystackStatus = patch.paystackStatus;
  if (patch.paystackTransactionId !== undefined) {
    tx.paystackTransactionId = patch.paystackTransactionId;
  }
  if (patch.verificationAttempts !== undefined) {
    tx.verificationAttempts = patch.verificationAttempts;
  }
  if (patch.lastError !== undefined) {
    tx.lastError = patch.lastError === null ? undefined : patch.lastError;
  }
  if (patch.fulfilledEntityId !== undefined) tx.fulfilledEntityId = patch.fulfilledEntityId;
  if (patch.fulfilledSlug !== undefined) tx.fulfilledSlug = patch.fulfilledSlug;
  if (patch.verifiedAt !== undefined) tx.verifiedAt = patch.verifiedAt;
  if (patch.fulfilledAt !== undefined) tx.fulfilledAt = patch.fulfilledAt;
  tx.updatedAt = new Date().toISOString();
  await writeLocalDb(db);
  return tx;
}

// ============================================================
// DISCOUNT CODES (DATABASE-BACKED PROMO CODES)
// ============================================================
export async function listDiscountCodes(): Promise<DiscountCodeRecord[]> {
  if (isSupabaseDatabaseConfigured()) {
    const remote = await sbListDiscountCodes();
    if (remote) return remote;
  }
  const db = await readLocalDb();
  return db.discountCodes || [];
}

export async function findDiscountCodeByCode(
  rawCode: string
): Promise<DiscountCodeRecord | null> {
  const code = normalizeDiscountCode(rawCode);
  if (!code) return null;
  if (isSupabaseDatabaseConfigured()) {
    return sbLookupDiscountCode(code);
  }
  const db = await readLocalDb();
  return (
    (db.discountCodes || []).find(
      (d) => d.code.toUpperCase() === code.toUpperCase()
    ) ?? null
  );
}

export async function createDiscountCode(input: {
  code: string;
  description?: string;
  discountType: DiscountType;
  discountValue: number;
  applicablePlans: DiscountPlanTarget[];
  maxUses?: number | null;
  expiresAt?: string | null;
  isActive?: boolean;
}): Promise<DiscountCodeRecord> {
  const code = normalizeDiscountCode(input.code);
  if (!code || code.length < 3) {
    throw new Error("Discount code must be at least 3 letters/numbers.");
  }
  const val = Math.round(Number(input.discountValue));
  if (!Number.isFinite(val) || val <= 0) {
    throw new Error("Discount value must be greater than 0.");
  }
  if (input.discountType === "percentage" && val > 100) {
    throw new Error("Percentage discount cannot exceed 100%.");
  }
  const plans: DiscountPlanTarget[] =
    input.applicablePlans && input.applicablePlans.length > 0
      ? input.applicablePlans
      : ["all"];

  if (isSupabaseDatabaseConfigured()) {
    const created = await sbCreateDiscountCode({
      ...input,
      code,
      discountValue: val,
      applicablePlans: plans,
    });
    if (!created) throw new Error("Failed to save discount code.");
    return created;
  }

  const db = await readLocalDb();
  const list = db.discountCodes || [];
  if (list.some((d) => d.code.toUpperCase() === code)) {
    throw new Error(`Discount code ${code} already exists.`);
  }
  const now = new Date().toISOString();
  const record: DiscountCodeRecord = {
    id: makeId("disc"),
    code,
    description: input.description?.trim() || "",
    discountType: input.discountType,
    discountValue: val,
    applicablePlans: plans,
    maxUses: input.maxUses && input.maxUses > 0 ? Math.round(input.maxUses) : null,
    timesUsed: 0,
    expiresAt: input.expiresAt || null,
    isActive: input.isActive ?? true,
    createdAt: now,
    updatedAt: now,
  };
  db.discountCodes = [record, ...list];
  await writeLocalDb(db);
  return record;
}

export async function updateDiscountCode(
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
  if (isSupabaseDatabaseConfigured()) {
    return sbUpdateDiscountCode(id, patch);
  }
  const db = await readLocalDb();
  const item = (db.discountCodes || []).find((d) => d.id === id);
  if (!item) return null;
  if (patch.description !== undefined) item.description = patch.description;
  if (patch.discountType !== undefined) item.discountType = patch.discountType;
  if (patch.discountValue !== undefined) item.discountValue = Math.round(patch.discountValue);
  if (patch.applicablePlans !== undefined) item.applicablePlans = patch.applicablePlans;
  if (patch.maxUses !== undefined) item.maxUses = patch.maxUses;
  if (patch.expiresAt !== undefined) item.expiresAt = patch.expiresAt;
  if (patch.isActive !== undefined) item.isActive = patch.isActive;
  item.updatedAt = new Date().toISOString();
  await writeLocalDb(db);
  return item;
}

export async function deleteDiscountCode(id: string): Promise<boolean> {
  if (isSupabaseDatabaseConfigured()) {
    const res = await sbDeleteDiscountCode(id);
    if (res !== null) return res;
  }
  const db = await readLocalDb();
  const list = db.discountCodes || [];
  const next = list.filter((d) => d.id !== id);
  if (next.length === list.length) return false;
  db.discountCodes = next;
  await writeLocalDb(db);
  return true;
}

export async function redeemDiscountCodeUsage(rawCode: string): Promise<boolean> {
  const code = normalizeDiscountCode(rawCode);
  if (!code) return false;
  if (isSupabaseDatabaseConfigured()) {
    return sbIncrementDiscountCodeUsage(code);
  }
  const db = await readLocalDb();
  const item = (db.discountCodes || []).find(
    (d) => d.code.toUpperCase() === code
  );
  if (!item || !item.isActive) return false;
  if (item.expiresAt && new Date(item.expiresAt).getTime() < Date.now()) return false;
  if (item.maxUses && item.timesUsed >= item.maxUses) return false;
  item.timesUsed += 1;
  item.updatedAt = new Date().toISOString();
  await writeLocalDb(db);
  return true;
}

// ============================================================
// ADMIN ACCOUNTS MANAGEMENT (SUPER ADMIN + TEAM ADMINS)
// ============================================================
export async function listAdminAccounts(): Promise<AdminAccountRecord[]> {
  if (isSupabaseDatabaseConfigured()) {
    const remote = await sbListAdminAccounts();
    if (remote) return remote;
  }
  const db = await readLocalDb();
  return db.adminAccounts || [];
}

export async function addOrPromoteAdminAccount(input: {
  email: string;
  fullName: string;
  password?: string;
  roleLevel?: AdminRoleLevel;
  addedByEmail?: string;
}): Promise<AdminAccountRecord> {
  const email = input.email.trim().toLowerCase();
  const fullName = input.fullName.trim() || email.split("@")[0];
  if (!email || !email.includes("@")) {
    throw new Error("Enter a valid admin email address.");
  }
  if (input.password && input.password.length < 6) {
    throw new Error("Password must be at least 6 characters.");
  }

  if (isSupabaseDatabaseConfigured()) {
    return sbAddOrPromoteAdmin({
      email,
      fullName,
      password: input.password,
      roleLevel: input.roleLevel,
    });
  }

  const db = await readLocalDb();
  let user = db.users.find((u) => u.email.toLowerCase() === email);
  if (user) {
    user.role = "admin";
    user.fullName = fullName;
    user.emailVerified = true;
    if (input.password && input.password.length >= 6) {
      user.passwordHash = hashPassword(input.password);
    }
  } else {
    if (!input.password || input.password.length < 6) {
      throw new Error(
        "Set an initial password (at least 6 characters) when creating a new admin account."
      );
    }
    user = {
      id: makeId("admin"),
      fullName,
      email,
      passwordHash: hashPassword(input.password),
      authProvider: "email",
      emailVerified: true,
      role: "admin",
      createdAt: new Date().toISOString(),
    };
    db.users.unshift(user);
  }

  const admins = db.adminAccounts || [];
  const existing = admins.find((a) => a.email.toLowerCase() === email);
  const now = new Date().toISOString();
  if (existing) {
    existing.userId = user.id;
    existing.fullName = fullName;
    existing.roleLevel = existing.isDefault
      ? "super_admin"
      : input.roleLevel === "super_admin"
      ? "super_admin"
      : "admin";
    existing.status = "active";
    existing.updatedAt = now;
    await writeLocalDb(db);
    return existing;
  }

  const record: AdminAccountRecord = {
    id: makeId("admin-acc"),
    userId: user.id,
    email,
    fullName,
    roleLevel: input.roleLevel === "super_admin" ? "super_admin" : "admin",
    isDefault: false,
    status: "active",
    addedByEmail: input.addedByEmail || "admin",
    createdAt: now,
    updatedAt: now,
  };
  db.adminAccounts = [...admins, record];
  await writeLocalDb(db);
  return record;
}

export async function setAdminAccountStatus(
  adminId: string,
  status: AdminAccountStatus
): Promise<AdminAccountRecord | null> {
  if (isSupabaseDatabaseConfigured()) {
    return sbSetAdminStatus(adminId, status);
  }
  const db = await readLocalDb();
  const item = (db.adminAccounts || []).find((a) => a.id === adminId);
  if (!item) return null;
  if (item.isDefault && status === "revoked") {
    throw new Error("The default super admin cannot be revoked.");
  }
  item.status = status;
  item.updatedAt = new Date().toISOString();
  const user = db.users.find((u) => u.email.toLowerCase() === item.email.toLowerCase());
  if (user) {
    user.role = status === "active" ? "admin" : "host";
  }
  await writeLocalDb(db);
  return item;
}

export async function removeAdminAccount(adminId: string): Promise<boolean> {
  if (isSupabaseDatabaseConfigured()) {
    return sbRemoveAdmin(adminId);
  }
  const db = await readLocalDb();
  const list = db.adminAccounts || [];
  const item = list.find((a) => a.id === adminId);
  if (!item) return false;
  if (item.isDefault) {
    throw new Error("The default super admin cannot be deleted.");
  }
  const user = db.users.find((u) => u.email.toLowerCase() === item.email.toLowerCase());
  if (user) {
    user.role = "host";
  }
  db.adminAccounts = list.filter((a) => a.id !== adminId);
  await writeLocalDb(db);
  return true;
}

// ============================================================
// STORY MUSIC LIBRARY (ADMIN CURATED, SEARCHABLE BY HOSTS)
// ============================================================
export async function listStoryMusic(options?: {
  includeInactive?: boolean;
  query?: string;
  category?: string;
}): Promise<StoryMusicTrack[]> {
  let tracks: StoryMusicTrack[];
  if (isSupabaseDatabaseConfigured()) {
    const remote = await sbListStoryMusic({
      includeInactive: options?.includeInactive,
    });
    tracks = remote || [];
  } else {
    const db = await readLocalDb();
    tracks = (db.storyMusic || []).filter((t) =>
      options?.includeInactive ? true : t.isActive
    );
  }

  const cat = (options?.category || "").trim().toLowerCase();
  if (cat && cat !== "all") {
    tracks = tracks.filter((t) => t.category.toLowerCase() === cat);
  }

  const q = (options?.query || "").trim().toLowerCase();
  if (q) {
    tracks = tracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.moodTags.some((tag) => tag.toLowerCase().includes(q))
    );
  }

  return tracks;
}

export async function createStoryMusicTrack(input: {
  title: string;
  artist?: string;
  category?: string;
  moodTags?: string[];
  audioUrl: string;
  durationLabel?: string | null;
  popularityRank?: number | null;
  isActive?: boolean;
  createdByEmail?: string | null;
}): Promise<StoryMusicTrack> {
  if (!input.title.trim()) {
    throw new Error("Enter a song title.");
  }
  if (!input.audioUrl.trim()) {
    throw new Error("Upload an audio file or paste an audio URL.");
  }

  if (isSupabaseDatabaseConfigured()) {
    const created = await sbCreateStoryMusic(input);
    if (!created) throw new Error("Failed to save track.");
    return created;
  }

  const db = await readLocalDb();
  const now = new Date().toISOString();
  const track: StoryMusicTrack = {
    id: makeId("trk"),
    title: input.title.trim(),
    artist: input.artist?.trim() || "",
    category: input.category?.trim() || "Wedding",
    moodTags: input.moodTags || [],
    audioUrl: input.audioUrl.trim(),
    durationLabel: input.durationLabel?.trim() || null,
    isActive: input.isActive ?? true,
    createdByEmail: input.createdByEmail || null,
    createdAt: now,
    updatedAt: now,
  };
  db.storyMusic = [track, ...(db.storyMusic || [])];
  await writeLocalDb(db);
  return track;
}

export async function updateStoryMusicTrack(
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
  if (isSupabaseDatabaseConfigured()) {
    return sbUpdateStoryMusic(id, patch);
  }
  const db = await readLocalDb();
  const item = (db.storyMusic || []).find((t) => t.id === id);
  if (!item) return null;
  if (patch.title !== undefined) item.title = patch.title.trim();
  if (patch.artist !== undefined) item.artist = patch.artist.trim();
  if (patch.category !== undefined) item.category = patch.category.trim();
  if (patch.moodTags !== undefined) item.moodTags = patch.moodTags;
  if (patch.audioUrl !== undefined) item.audioUrl = patch.audioUrl.trim();
  if (patch.durationLabel !== undefined) item.durationLabel = patch.durationLabel;
  if (patch.popularityRank !== undefined) item.popularityRank = patch.popularityRank;
  if (patch.isActive !== undefined) item.isActive = patch.isActive;
  item.updatedAt = new Date().toISOString();
  await writeLocalDb(db);
  return item;
}

export async function deleteStoryMusicTrack(id: string): Promise<boolean> {
  if (isSupabaseDatabaseConfigured()) {
    const ok = await sbDeleteStoryMusic(id);
    if (ok !== null) return ok;
  }
  const db = await readLocalDb();
  const list = db.storyMusic || [];
  const next = list.filter((t) => t.id !== id);
  if (next.length === list.length) return false;
  db.storyMusic = next;
  await writeLocalDb(db);
  return true;
}

export async function markReferencePaid(reference: string): Promise<boolean> {
  if (isSupabaseDatabaseConfigured()) {
    const remote = await sbMarkReferencePaid(reference);
    if (remote !== null) return remote;
  }
  const db = await readLocalDb();
  let updated = false;
  for (const bundle of db.events) {
    for (const cash of bundle.cashGifts) {
      if (cash.paystackReference === reference) {
        cash.paymentStatus = "paid";
        updated = true;
      }
    }
    for (const pledge of bundle.pledges) {
      if (pledge.paystackReference === reference) {
        pledge.paymentStatus = "paid";
        updated = true;
      }
    }
    for (const order of bundle.outfitOrders) {
      if (order.paystackReference === reference) {
        order.paymentStatus = "paid";
        updated = true;
      }
    }
  }
  if (updated) {
    await writeLocalDb(db);
  }
  return updated;
}

// ============================================================
// EVENT PLAN UPGRADES & MULTI-COORDINATOR ACCESS (GRAND TIER)
// ============================================================
export async function upgradeEventPlan(
  slug: string,
  targetTier: PlanTier
): Promise<FullEventBundle | null> {
  const existing = await getEventBySlug(slug);
  if (!existing) return null;

  if (!isValidUpgradeTarget(existing.event.planTier, targetTier)) {
    return existing;
  }

  const nextCapacity = Math.max(
    existing.event.guestCapacity || 0,
    getGuestCapacityForTier(targetTier)
  );

  // Switch on every section the new plan unlocks so it takes effect immediately
  // on both the dashboard and the guest site (hosts can still turn them off).
  const before = getTierEntitlements(existing.event.planTier);
  const after = getTierEntitlements(targetTier);
  const patch: Partial<EventRecord> = {
    planTier: targetTier,
    guestCapacity: nextCapacity,
    ...(!before.canUseAsoEbi && after.canUseAsoEbi ? { enableOutfitBooking: true } : {}),
    ...(!before.canUseWelcomeCurtain && after.canUseWelcomeCurtain
      ? { enableWelcomeCurtain: true }
      : {}),
  };

  return updateEvent(existing.event.slug, patch);
}

export async function listEventCoordinators(
  slug: string
): Promise<EventCoordinator[]> {
  if (isSupabaseDatabaseConfigured()) {
    const remote = await sbListEventCoordinators(slug);
    if (remote) return remote;
  }
  const db = await readLocalDb();
  const bundle = db.events.find(
    (b) => b.event.slug.toLowerCase() === slug.toLowerCase()
  );
  return bundle?.coordinators || [];
}

export async function addEventCoordinator(
  slug: string,
  input: {
    email: string;
    fullName?: string;
    role?: string;
    addedByEmail?: string | null;
  }
): Promise<EventCoordinator | null> {
  const cleanEmail = input.email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes("@")) {
    throw new Error("Enter a valid email address for the coordinator.");
  }

  if (isSupabaseDatabaseConfigured()) {
    const remote = await sbAddEventCoordinator(slug, {
      ...input,
      email: cleanEmail,
    });
    if (remote) return remote;
  }

  const db = await readLocalDb();
  const bundle = db.events.find(
    (b) => b.event.slug.toLowerCase() === slug.toLowerCase()
  );
  if (!bundle) return null;

  if (!bundle.coordinators) bundle.coordinators = [];
  const existing = bundle.coordinators.find(
    (c) => c.email.toLowerCase() === cleanEmail
  );
  if (existing) return existing;

  const coord: EventCoordinator = {
    id: makeId("coord"),
    eventId: bundle.event.id,
    email: cleanEmail,
    fullName: input.fullName?.trim() || cleanEmail.split("@")[0],
    role: input.role?.trim() || "coordinator",
    addedByEmail: input.addedByEmail || null,
    createdAt: new Date().toISOString(),
  };
  bundle.coordinators.push(coord);
  bundle.event.coordinatorEmails = bundle.coordinators.map((c) => c.email);
  await writeLocalDb(db);
  return coord;
}

export async function removeEventCoordinator(
  slug: string,
  coordinatorId: string
): Promise<boolean> {
  if (isSupabaseDatabaseConfigured()) {
    const ok = await sbRemoveEventCoordinator(slug, coordinatorId);
    if (ok !== null) return ok;
  }
  const db = await readLocalDb();
  const bundle = db.events.find(
    (b) => b.event.slug.toLowerCase() === slug.toLowerCase()
  );
  if (!bundle || !bundle.coordinators) return false;
  const next = bundle.coordinators.filter((c) => c.id !== coordinatorId);
  if (next.length === bundle.coordinators.length) return false;
  bundle.coordinators = next;
  bundle.event.coordinatorEmails = next.map((c) => c.email);
  await writeLocalDb(db);
  return true;
}
