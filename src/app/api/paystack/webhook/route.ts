import { NextResponse } from "next/server";
import { verifyPaystackWebhookSignature } from "@/lib/paystack";
import { verifyAndFulfillPayment } from "@/lib/payment-recovery";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-paystack-signature");

  if (!verifyPaystackWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid Paystack signature." }, { status: 401 });
  }

  try {
    const payload = JSON.parse(rawBody) as {
      event?: string;
      data?: { reference?: string };
    };

    if (payload.event === "charge.success" && payload.data?.reference) {
      await verifyAndFulfillPayment(payload.data.reference);
    }

    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: "Malformed payload." }, { status: 400 });
  }
}
