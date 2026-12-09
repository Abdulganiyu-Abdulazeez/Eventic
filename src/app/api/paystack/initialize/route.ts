import { NextResponse } from "next/server";
import {
  generatePaystackReference,
  initializePaystackTransaction,
} from "@/lib/paystack";
import { getEventBySlug } from "@/lib/store";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const amountNgn = Number(body.amountNgn);
    const email = String(body.email || "").trim() || "guest@eventic.ng";
    const eventSlug = body.eventSlug ? String(body.eventSlug).trim() : undefined;

    if (!amountNgn || amountNgn < 100) {
      return NextResponse.json(
        { error: "Amount must be at least ₦100." },
        { status: 400 }
      );
    }

    // If paying a guest cash gift / gift value / outfit order on an event with a
    // connected payout subaccount, automatically split & settle straight to the host's bank!
    let subaccountCode: string | undefined;
    if (eventSlug && body.prefix !== "EVT_PLAN") {
      const bundle = await getEventBySlug(eventSlug);
      const code = bundle?.event.bankDetails?.subaccountCode;
      if (code && !bundle?.event.isDemo && !code.startsWith("ACCT_demo")) {
        subaccountCode = code;
      }
    }

    const reference = generatePaystackReference(body.prefix || "EVT");
    const init = await initializePaystackTransaction({
      email,
      amountNgn,
      reference,
      callbackUrl: body.callbackUrl,
      subaccountCode,
      metadata: {
        ...(body.metadata || {}),
        eventSlug,
        autoPayoutSubaccount: subaccountCode,
      },
    });

    return NextResponse.json(init, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not start online checkout.",
      },
      { status: 500 }
    );
  }
}
