import { parseTradition } from "@/lib/event-design";
import { verifyPaystackTransaction } from "@/lib/paystack";
import {
  createCashGift,
  createEvent,
  createGiftPledge,
  createOutfitOrder,
  getEventByPaystackReference,
  getPaymentTransactionByReference,
  listPendingPaymentTransactionsForHost,
  markReferencePaid,
  redeemDiscountCodeUsage,
  updatePaymentTransaction,
  upgradeEventPlan,
} from "@/lib/store";
import type {
  EventType,
  PaymentTransactionKind,
  PlanTier,
  SessionUser,
} from "@/lib/types";

export interface PaymentVerificationOutcome {
  verified: boolean;
  state: "verified" | "verifying" | "failed";
  retryable: boolean;
  reference: string;
  kind?: PaymentTransactionKind;
  alreadyFulfilled?: boolean;
  amountNgn?: number;
  fulfilledSlug?: string;
  fulfilledEntityId?: string;
  message?: string;
}

/**
 * Authoritative, idempotent payment verification & fulfillment engine.
 * Safe to invoke from callback redirect, client verify/retry, webhook, or dashboard auto-reconciliation.
 */
export async function verifyAndFulfillPayment(
  reference: string,
  options?: {
    session?: SessionUser | null;
    fallbackKind?: PaymentTransactionKind;
    fallbackPayload?: Record<string, unknown>;
    fallbackEventSlug?: string;
  }
): Promise<PaymentVerificationOutcome> {
  const cleanRef = reference.trim();
  if (!cleanRef) {
    return {
      verified: false,
      state: "failed",
      retryable: false,
      reference: "",
      message: "Payment reference is missing.",
    };
  }

  const tx = await getPaymentTransactionByReference(cleanRef);

  // Fast-path idempotency: already fulfilled in ledger
  if (tx?.status === "verified" && tx.fulfilledAt) {
    return {
      verified: true,
      state: "verified",
      retryable: false,
      reference: cleanRef,
      kind: tx.kind,
      alreadyFulfilled: true,
      amountNgn: tx.paidAmountNgn || tx.expectedAmountNgn,
      fulfilledSlug: tx.fulfilledSlug || tx.eventSlug,
      fulfilledEntityId: tx.fulfilledEntityId,
      message: "Payment already verified and fulfilled.",
    };
  }

  // Also check if an event was already created for this Paystack reference
  const existingEvent = await getEventByPaystackReference(cleanRef);
  if (existingEvent) {
    await updatePaymentTransaction(cleanRef, {
      status: "verified",
      fulfilledEntityId: existingEvent.event.id,
      fulfilledSlug: existingEvent.event.slug,
      fulfilledAt: new Date().toISOString(),
      verifiedAt: tx?.verifiedAt || new Date().toISOString(),
      lastError: null,
    }).catch(() => {});

    return {
      verified: true,
      state: "verified",
      retryable: false,
      reference: cleanRef,
      kind: "event_checkout",
      alreadyFulfilled: true,
      amountNgn: tx?.expectedAmountNgn,
      fulfilledSlug: existingEvent.event.slug,
      fulfilledEntityId: existingEvent.event.id,
      message: "Your event is already live.",
    };
  }

  // Double-check directly against Paystack's official /transaction/verify endpoint (with 3x retries)
  const verification = await verifyPaystackTransaction(
    cleanRef,
    tx?.expectedAmountNgn
  );
  const attempts = (tx?.verificationAttempts || 0) + 1;

  // Network hiccup / timeout / bank processing -> NEVER drop the payment!
  if (verification.state === "network_error" || verification.state === "pending") {
    await updatePaymentTransaction(cleanRef, {
      status: "verifying",
      paystackStatus: verification.paystackStatus || "network_retry",
      verificationAttempts: attempts,
      lastError: verification.error || "Temporary network error contacting payment gateway.",
    }).catch(() => {});

    return {
      verified: false,
      state: "verifying",
      retryable: true,
      reference: cleanRef,
      kind: tx?.kind || options?.fallbackKind,
      message:
        verification.error ||
        "Could not reach payment confirmation immediately due to network conditions. Your reference is saved — click Re-verify in a moment.",
    };
  }

  // Gateway explicitly reported failed / abandoned / underpaid
  if (!verification.verified) {
    await updatePaymentTransaction(cleanRef, {
      status: "failed",
      paystackStatus: verification.paystackStatus || "failed",
      verificationAttempts: attempts,
      lastError: verification.error || "Payment not completed.",
    }).catch(() => {});

    return {
      verified: false,
      state: "failed",
      retryable: false,
      reference: cleanRef,
      kind: tx?.kind || options?.fallbackKind,
      message: verification.error || "Payment was not completed.",
    };
  }

  // Verified by Paystack! Record verification timestamp before fulfilling
  const nowIso = new Date().toISOString();
  await updatePaymentTransaction(cleanRef, {
    status: "verified",
    paidAmountNgn: verification.amountNgn ?? tx?.expectedAmountNgn,
    paystackStatus: verification.paystackStatus || "success",
    paystackTransactionId: verification.transactionId,
    verificationAttempts: attempts,
    verifiedAt: nowIso,
    lastError: null,
  }).catch(() => {});

  // Host purchases (event launch / plan upgrade) are ONLY fulfilled from the server ledger,
  // never from client-supplied kind/payload, so a cheap payment cannot be replayed as a plan.
  const fallbackKind =
    options?.fallbackKind === "cash_gift" ||
    options?.fallbackKind === "wishlist_cash" ||
    options?.fallbackKind === "aso_ebi"
      ? options.fallbackKind
      : undefined;
  const kind = tx?.kind || fallbackKind;
  // The amount Paystack actually settled is authoritative for guest gift records.
  const settledAmountNgn = verification.amountNgn ?? tx?.expectedAmountNgn ?? 0;
  const payload =
    tx?.payload && Object.keys(tx.payload).length > 0
      ? tx.payload
      : options?.fallbackPayload || {};
  const targetSlug = tx?.eventSlug || options?.fallbackEventSlug;

  let fulfilledEntityId: string | undefined;
  let fulfilledSlug: string | undefined = targetSlug;

  try {
    if (kind === "event_checkout") {
      const hostId = tx?.hostUserId || options?.session?.userId;
      const hostEmail =
        (typeof payload.hostEmail === "string" && payload.hostEmail) ||
        tx?.customerEmail ||
        options?.session?.email;

      if (hostId && typeof payload.title === "string" && payload.title.trim()) {
        const bundle = await createEvent({
          title: String(payload.title),
          subtitle: payload.subtitle ? String(payload.subtitle) : undefined,
          celebrantNames: String(payload.celebrantNames || payload.title),
          eventType: (payload.eventType as EventType) || "wedding",
          slug: payload.slug ? String(payload.slug) : undefined,
          hashtag: payload.hashtag ? String(payload.hashtag) : undefined,
          eventDate: String(payload.eventDate || new Date(Date.now() + 30 * 86400000).toISOString()),
          eventEndTime: payload.eventEndTime ? String(payload.eventEndTime) : undefined,
          city: String(payload.city || "Lagos"),
          venueName: String(payload.venueName || "Main Event Venue"),
          venueAddress: String(payload.venueAddress || payload.venueName || "Lagos"),
          mapUrl: payload.mapUrl ? String(payload.mapUrl) : undefined,
          primaryColor: payload.primaryColor ? String(payload.primaryColor) : undefined,
          secondaryColor: payload.secondaryColor ? String(payload.secondaryColor) : undefined,
          planTier: (payload.planTier as PlanTier) || "royal",
          hostId,
          hostEmail,
          hostPhone: payload.hostPhone ? String(payload.hostPhone) : undefined,
          paystackReference: cleanRef,
          tradition: parseTradition(payload.tradition),
          weddingMusicStyle:
            payload.weddingMusicStyle === "muslim" ||
            payload.weddingMusicStyle === "christian" ||
            payload.weddingMusicStyle === "general"
              ? payload.weddingMusicStyle
              : undefined,
          discountCode:
            tx?.discountCode ||
            (typeof payload.discountCode === "string" ? payload.discountCode : undefined),
          discountAmountNgn:
            tx?.discountAmountNgn ??
            (typeof payload.discountAmountNgn === "number"
              ? payload.discountAmountNgn
              : undefined),
        });

        const appliedCode =
          tx?.discountCode ||
          (typeof payload.discountCode === "string" ? payload.discountCode : undefined);
        if (appliedCode) {
          await redeemDiscountCodeUsage(appliedCode).catch(() => {});
        }

        fulfilledEntityId = bundle.event.id;
        fulfilledSlug = bundle.event.slug;
      }
    } else if (kind === "plan_upgrade" && targetSlug) {
      const targetTier = String(payload.targetTier || "") as PlanTier;
      if (targetTier === "royal" || targetTier === "grand") {
        const upgraded = await upgradeEventPlan(targetSlug, targetTier);
        const appliedCode =
          tx?.discountCode ||
          (typeof payload.discountCode === "string" ? payload.discountCode : undefined);
        if (appliedCode) {
          await redeemDiscountCodeUsage(appliedCode).catch(() => {});
        }
        fulfilledEntityId = upgraded?.event.id;
        fulfilledSlug = upgraded?.event.slug || targetSlug;
      }
    } else if (kind === "cash_gift" && targetSlug) {
      const marked = await markReferencePaid(cleanRef);
      if (!marked && payload.guestName && settledAmountNgn > 0) {
        const created = await createCashGift(targetSlug, {
          guestName: String(payload.guestName),
          guestEmail: String(payload.guestEmail || tx?.customerEmail || "guest@eventic.ng"),
          guestPhone: String(payload.guestPhone || "—"),
          amountNgn: settledAmountNgn,
          giftMode: "instant_pay",
          isAnonymous: Boolean(payload.isAnonymous),
          message: payload.message ? String(payload.message) : undefined,
          paymentStatus: "paid",
          paystackReference: cleanRef,
        });
        fulfilledEntityId = created?.id;
      }
    } else if (kind === "wishlist_cash" && targetSlug) {
      const marked = await markReferencePaid(cleanRef);
      if (!marked && payload.guestName) {
        const created = await createGiftPledge(targetSlug, {
          giftItemId: payload.giftItemId ? String(payload.giftItemId) : undefined,
          pledgeType: "cash_value",
          guestName: String(payload.guestName),
          guestEmail: payload.guestEmail ? String(payload.guestEmail) : tx?.customerEmail,
          guestPhone: String(payload.guestPhone || "—"),
          amountNgn: settledAmountNgn,
          isAnonymous: Boolean(payload.isAnonymous),
          note: payload.note ? String(payload.note) : undefined,
          paymentStatus: "paid",
          paystackReference: cleanRef,
        });
        fulfilledEntityId = created?.pledge.id;
      }
    } else if (kind === "aso_ebi" && targetSlug) {
      const marked = await markReferencePaid(cleanRef);
      if (!marked && payload.outfitItemId && payload.guestName) {
        const created = await createOutfitOrder(targetSlug, {
          outfitItemId: String(payload.outfitItemId),
          guestName: String(payload.guestName),
          guestEmail: String(payload.guestEmail || tx?.customerEmail || "guest@eventic.ng"),
          guestPhone: String(payload.guestPhone || "—"),
          sizeOrOption: String(payload.sizeOrOption || "Standard"),
          quantity: Number(payload.quantity || 1),
          deliveryNote: payload.deliveryNote ? String(payload.deliveryNote) : undefined,
          paymentStatus: "paid",
          paystackReference: cleanRef,
        });
        fulfilledEntityId = created?.id;
      }
    } else {
      await markReferencePaid(cleanRef);
    }

    if (fulfilledEntityId || kind !== "event_checkout") {
      await updatePaymentTransaction(cleanRef, {
        status: "verified",
        fulfilledEntityId,
        fulfilledSlug,
        fulfilledAt: new Date().toISOString(),
        lastError: null,
      }).catch(() => {});
    }

    return {
      verified: true,
      state: "verified",
      retryable: false,
      reference: cleanRef,
      kind,
      amountNgn: verification.amountNgn ?? tx?.expectedAmountNgn,
      fulfilledSlug,
      fulfilledEntityId,
      message: "Payment verified and confirmed.",
    };
  } catch (err) {
    // Payment IS verified by Paystack, but DB write hit a transient snag —
    // keep status = 'verifying' so the user can retry fulfillment without paying twice!
    const errMsg =
      err instanceof Error ? err.message : "Could not finalize record after verification.";
    await updatePaymentTransaction(cleanRef, {
      status: "verifying",
      lastError: `Verified by payment gateway, retrying activation: ${errMsg}`,
    }).catch(() => {});

    return {
      verified: false,
      state: "verifying",
      retryable: true,
      reference: cleanRef,
      kind,
      message: `Your payment (${cleanRef}) succeeded, and we are finishing your setup. Click Re-verify to complete activation — do not pay again.`,
    };
  }
}

/**
 * Automatically checks all recent pending/verifying event payments for a signed-in host
 * against Paystack's verify endpoint so no paid event is ever lost.
 */
export async function reconcileHostPendingPayments(session: SessionUser): Promise<{
  checked: number;
  recovered: Array<{ reference: string; slug?: string }>;
  stillPending: Array<{ reference: string; createdAt: string; amountNgn: number; lastError?: string }>;
}> {
  const pendingTxs = await listPendingPaymentTransactionsForHost(session.userId);
  const recovered: Array<{ reference: string; slug?: string }> = [];
  const stillPending: Array<{
    reference: string;
    createdAt: string;
    amountNgn: number;
    lastError?: string;
  }> = [];

  for (const tx of pendingTxs) {
    const res = await verifyAndFulfillPayment(tx.reference, { session });
    if (res.verified) {
      recovered.push({ reference: tx.reference, slug: res.fulfilledSlug });
    } else if (res.state === "verifying") {
      stillPending.push({
        reference: tx.reference,
        createdAt: tx.createdAt,
        amountNgn: tx.expectedAmountNgn,
        lastError: res.message,
      });
    }
  }

  return { checked: pendingTxs.length, recovered, stillPending };
}
