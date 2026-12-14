import { NextResponse } from "next/server";
import { canManageEvent, isEventOwner, requireHostApi } from "@/lib/auth";
import {
  createDynamicSubaccount,
  fetchSubaccountDetails,
  listNigerianBanks,
  resolveBankAccount,
} from "@/lib/paystack";
import { getEventBySlug, getPlatformSettings, updateEvent } from "@/lib/store";

export async function GET(request: Request) {
  const auth = await requireHostApi();
  if (!auth.allowed || !auth.session) {
    return NextResponse.json(
      { error: auth.reason || "Authentication required." },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const slug = String(searchParams.get("slug") || "").trim();
  if (!slug) {
    return NextResponse.json({ error: "Event slug is required." }, { status: 400 });
  }

  const bundle = await getEventBySlug(slug);
  if (!bundle) {
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  }
  if (!canManageEvent(auth.session, bundle.event)) {
    return NextResponse.json(
      { error: "You do not have permission to inspect payout settings for this event." },
      { status: 403 }
    );
  }

  const code = bundle.event.bankDetails?.subaccountCode;
  if (!code) {
    return NextResponse.json({
      synced: false,
      error: "No bank subaccount has been connected for this event yet.",
    });
  }

  const status = await fetchSubaccountDetails(code);
  return NextResponse.json({
    synced: status.verified && status.active,
    ...status,
  });
}

export async function POST(request: Request) {
  const auth = await requireHostApi();
  if (!auth.allowed || !auth.session) {
    return NextResponse.json(
      { error: auth.reason || "Authentication required." },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const slug = String(body.slug || "").trim();
    const bankCode = String(body.bankCode || "").trim();
    const accountNumber = String(body.accountNumber || "").replace(/\D/g, "");
    const accountNameOverride = String(body.accountName || "").trim();

    if (!slug || !bankCode || accountNumber.length !== 10) {
      return NextResponse.json(
        { error: "Select a Nigerian bank and enter a valid 10-digit account number." },
        { status: 400 }
      );
    }

    const bundle = await getEventBySlug(slug);
    if (!bundle) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }
    // Payout destination is owner-only: co-hosts must never redirect guest money
    if (!isEventOwner(auth.session, bundle.event)) {
      return NextResponse.json(
        { error: "Only the main event owner can update payout settings for this event." },
        { status: 403 }
      );
    }

    const [resolved, settings, banks] = await Promise.all([
      resolveBankAccount(accountNumber, bankCode),
      getPlatformSettings(),
      listNigerianBanks(),
    ]);

    const resolvedName =
      resolved.mode === "live"
        ? resolved.accountName
        : accountNameOverride || bundle.event.celebrantNames;

    const sub = await createDynamicSubaccount({
      businessName: `${bundle.event.title} (${resolvedName})`,
      bankCode,
      accountNumber,
      percentageCharge: settings.paystackFeePercent,
    });

    const bankLabel =
      banks.find((b) => b.code === bankCode)?.name || sub.settlementBank;

    const updated = await updateEvent(slug, {
      bankDetails: {
        bankName: bankLabel,
        bankCode,
        accountName: resolvedName,
        accountNumber: sub.accountNumber,
        subaccountCode: sub.subaccountCode,
        autoPayoutEnabled: true,
      },
    });

    return NextResponse.json({
      bankDetails: updated?.event.bankDetails,
      mode: sub.mode,
      feePercent: settings.paystackFeePercent,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not connect automatic bank payout.",
      },
      { status: 400 }
    );
  }
}
