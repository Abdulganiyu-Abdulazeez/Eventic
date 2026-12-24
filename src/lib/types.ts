import type { EventDesign } from "./event-design";

export type EventType =
  | "wedding"
  | "birthday"
  | "graduation"
  | "anniversary"
  | "naming"
  | "other";

export type PlanTier = "celebration" | "royal" | "grand";

export type HostSignupStatus = "pending" | "approved" | "suspended";

export type UserRole = "host" | "admin";

export interface UserAccount {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  passwordHash?: string;
  authProvider: "email" | "google";
  emailVerified: boolean;
  verificationCode?: string;
  passwordResetCode?: string;
  passwordResetExpiresAt?: string;
  role: UserRole;
  createdAt: string;
}

export interface SessionUser {
  userId: string;
  email: string;
  fullName: string;
  role: UserRole;
  emailVerified: boolean;
  authProvider: "email" | "google";
}

export interface ColorSwatch {
  label: string;
  colorName: string;
  hex: string;
}

export interface EventContact {
  side: string;
  name: string;
  phone: string;
  role?: string;
}

export interface PrayerOrQuote {
  eyebrow: string;
  /** Shown until the event day. Empty means Eventic's own words for the kind of event. */
  text: string;
  /** Shown on the event day. */
  day?: string;
  /** Shown once the event has passed. */
  after?: string;
  source?: string;
}

export interface BankDetails {
  bankName: string;
  bankCode?: string;
  accountName: string;
  accountNumber: string;
  subaccountCode?: string;
  autoPayoutEnabled?: boolean;
}

export interface ScheduleItem {
  id: string;
  eventId: string;
  timeLabel: string;
  title: string;
  description: string;
  sortOrder: number;
  /** Hidden items stay in the dashboard but are not shown to guests */
  isHidden?: boolean;
}

export interface GiftItem {
  id: string;
  eventId: string;
  title: string;
  description: string;
  category: string;
  estimatedPriceNgn: number;
  imageUrl: string;
  storeUrl?: string;
  quantityNeeded: number;
  quantityPledged: number;
  isCustomGuestGift: boolean;
  submittedByName?: string;
  sortOrder: number;
  createdAt: string;
}

export interface GiftPledge {
  id: string;
  eventId: string;
  giftItemId?: string;
  giftTitle: string;
  pledgeType: "item" | "cash_value" | "custom_item";
  guestName: string;
  guestEmail?: string;
  guestPhone: string;
  amountNgn: number;
  promisedDate?: string;
  isAnonymous: boolean;
  customItemName?: string;
  customItemImageUrl?: string;
  note?: string;
  paymentStatus: "pledged" | "paid" | "fulfilled";
  paystackReference?: string;
  createdAt: string;
}

export interface CashGift {
  id: string;
  eventId: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  amountNgn: number;
  giftMode: "instant_pay" | "pledge";
  promisedDate?: string;
  isAnonymous: boolean;
  message?: string;
  paymentStatus: "pending" | "pledged" | "paid";
  paystackReference?: string;
  createdAt: string;
}

export interface OutfitItem {
  id: string;
  eventId: string;
  name: string;
  description: string;
  audienceTag: string;
  priceNgn: number;
  imageUrl: string;
  availableSizes: string[];
  stockQuantity: number;
  soldQuantity: number;
  orderDeadline?: string;
}

export interface OutfitOrder {
  id: string;
  eventId: string;
  outfitItemId: string;
  outfitName: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  sizeOrOption: string;
  quantity: number;
  totalAmountNgn: number;
  deliveryNote?: string;
  paymentStatus: "pending" | "paid" | "delivered";
  paystackReference?: string;
  createdAt: string;
}

export interface RsvpRecord {
  id: string;
  eventId: string;
  guestName: string;
  guestEmail?: string;
  guestPhone: string;
  guestsCount: number;
  partySide: string;
  dietaryOrNote?: string;
  accessCode: string;
  checkedIn: boolean;
  createdAt: string;
}

export interface EventRecord {
  id: string;
  hostId: string;
  slug: string;
  hashtag: string;
  eventType: EventType;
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
  colorSwatches: ColorSwatch[];
  prayerOrQuote?: PrayerOrQuote;
  bankDetails?: BankDetails;
  contacts: EventContact[];
  rsvpDeadline?: string;
  guestCapacity: number;
  enableWelcomeCurtain: boolean;
  enableDirections?: boolean;
  enableSchedule?: boolean;
  enableDressCode?: boolean;
  enableGifts?: boolean;
  enableCustomGifts: boolean;
  enableCashGifts: boolean;
  enableOutfitBooking: boolean;
  enableRsvp?: boolean;
  enableWishes?: boolean;
  enableContacts?: boolean;
  planTier: PlanTier;
  paymentStatus: "pending" | "paid";
  paystackReference?: string;
  discountCode?: string;
  discountAmountNgn?: number;
  coordinatorEmails?: string[];
  isPublished: boolean;
  isDemo?: boolean;
  /** Template, host prayers and text flyer. Unset means the default for the event type. */
  design?: EventDesign;
  createdAt: string;
}

export interface GuestDua {
  id: string;
  eventId: string;
  guestName: string;
  message: string;
  isAnonymous: boolean;
  isHidden: boolean;
  ameenCount: number;
  createdAt: string;
}

export interface EventCoordinator {
  id: string;
  eventId: string;
  email: string;
  fullName: string;
  role: string;
  addedByEmail?: string | null;
  createdAt: string;
}

export type PaymentTransactionKind =
  | "event_checkout"
  | "plan_upgrade"
  | "cash_gift"
  | "wishlist_cash"
  | "aso_ebi";

export type PaymentTransactionStatus =
  | "pending"
  | "verifying"
  | "verified"
  | "failed";

export interface PaymentTransactionRecord {
  id: string;
  reference: string;
  kind: PaymentTransactionKind;
  status: PaymentTransactionStatus;
  expectedAmountNgn: number;
  paidAmountNgn?: number;
  currency: string;
  discountCode?: string;
  discountAmountNgn?: number;
  hostUserId?: string;
  customerEmail: string;
  eventSlug?: string;
  payload: Record<string, unknown>;
  paystackStatus?: string;
  paystackTransactionId?: string;
  verificationAttempts: number;
  lastError?: string;
  fulfilledEntityId?: string;
  fulfilledSlug?: string;
  verifiedAt?: string;
  fulfilledAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type DiscountType = "percentage" | "fixed";

export type DiscountPlanTarget = "all" | PlanTier;

export interface DiscountCodeRecord {
  id: string;
  code: string;
  description: string;
  discountType: DiscountType;
  discountValue: number;
  applicablePlans: DiscountPlanTarget[];
  maxUses?: number | null;
  timesUsed: number;
  expiresAt?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DiscountEvaluation {
  valid: boolean;
  reason?: string;
  code?: string;
  description?: string;
  discountType?: DiscountType;
  discountValue?: number;
  originalAmountNgn: number;
  discountAmountNgn: number;
  finalAmountNgn: number;
  isFree: boolean;
  label?: string;
}

export type AdminRoleLevel = "super_admin" | "admin";

export type AdminAccountStatus = "active" | "revoked";

export interface AdminAccountRecord {
  id: string;
  userId?: string | null;
  email: string;
  fullName: string;
  roleLevel: AdminRoleLevel;
  isDefault: boolean;
  status: AdminAccountStatus;
  addedByEmail?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StoryMusicTrack {
  id: string;
  title: string;
  artist: string;
  category: string;
  moodTags: string[];
  audioUrl: string;
  durationLabel?: string | null;
  /** 1 = most popular in its category; lower numbers are unlocked first on smaller plans */
  popularityRank?: number | null;
  isActive: boolean;
  createdByEmail?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FullEventBundle {
  event: EventRecord;
  schedule: ScheduleItem[];
  gifts: GiftItem[];
  pledges: GiftPledge[];
  cashGifts: CashGift[];
  outfits: OutfitItem[];
  outfitOrders: OutfitOrder[];
  rsvps: RsvpRecord[];
  coordinators?: EventCoordinator[];
  duas?: GuestDua[];
  /** How many times guests have said each prayer on the page, by prayer id. */
  recitations?: Record<string, number>;
}

export interface HostAccount {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  plannedEventType: EventType;
  planTier: PlanTier;
  status: HostSignupStatus;
  authProvider?: "email" | "google";
  emailVerified?: boolean;
  notes?: string;
  createdAt: string;
}

export interface PlatformSettings {
  platformName: string;
  supportEmail: string;
  supportWhatsapp: string;
  paystackFeePercent: number;
  celebrationPriceNgn: number; // Basic (₦20,000)
  royalPriceNgn: number; // Popular (₦30,000)
  grandPriceNgn: number; // Grand (₦50,000)
  requireHostApproval: boolean;
  allowPublicSignups: boolean;
  maintenanceMode: boolean;
  defaultPrimaryColor: string;
  defaultSecondaryColor: string;
  updatedAt: string;
}

export interface PricingPlan {
  id: PlanTier;
  name: string;
  priceNgn: number;
  summary: string;
  badge?: string;
  features: string[];
}

export function getPricingPlans(settings?: PlatformSettings): PricingPlan[] {
  return [
    {
      id: "celebration",
      name: "Basic",
      priceNgn: settings?.celebrationPriceNgn ?? 20000,
      summary: "For birthdays, dinners, naming ceremonies, and intimate parties.",
      features: [
        "Personal event link (/your-hashtag) & up to 250 guest seats",
        "Gift wishlist plus guest off-list photo uploads",
        "Contributions towards gifts, paid by card through Paystack",
        "Order of events, dress code & auto Google Maps directions",
        "1 song per music category (1 host user)",
      ],
    },
    {
      id: "royal",
      name: "Popular",
      priceNgn: settings?.royalPriceNgn ?? 30000,
      summary: "Made for weddings, engagements, and big family celebrations.",
      badge: "Most Chosen",
      features: [
        "Everything in Basic + up to 1,000 guest seats",
        "Welcome Curtain splash screen & two-colour event theme",
        "3 songs per music category + upload your own song",
        "1 host user (upgrade to Grand anytime for CSV & team access)",
      ],
    },
    {
      id: "grand",
      name: "Grand",
      priceNgn: settings?.grandPriceNgn ?? 50000,
      summary: "Everything unlocked — motion graphics, sleek cursor effects, team access & unlimited guests.",
      features: [
        "Everything in Popular + up to 5,000 guest seats",
        "Matching Outfits store: guests book & pay for event outfits",
        "Every song in the music library",
        "Motion graphics & sleek event-matched cursor effects",
        "RSVP guest list CSV export for gate check-in",
        "Multi-coordinator dashboard access for family & planners",
        "Zero locks — every Eventic feature unlocked from day one",
      ],
    },
  ];
}

export function formatNgn(amount: number): string {
  return `₦${Math.round(amount).toLocaleString("en-NG")}`;
}
