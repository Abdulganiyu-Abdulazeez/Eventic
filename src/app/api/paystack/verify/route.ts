import { NextResponse } from "next/server";
import { verifyPaystackTransaction } from "@/lib/paystack";
import { markReferencePaid } from "@/lib/store";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const reference = String(body.reference || "").trim();
    if (!reference) {
      return NextResponse.json({ error: "Reference is required." }, { status: 400 });
    }

    const result = await verifyPaystackTransaction(reference);
    if (result.verified) {
      await markReferencePaid(reference);
    }

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Verification failed." },
      { status: 500 }
    );
  }
}
