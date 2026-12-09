import { NextResponse } from "next/server";
import { verifyPaystackTransaction } from "@/lib/paystack";
import { markReferencePaid } from "@/lib/store";

/**
 * Default Paystack Callback URL (e.g. https://useeventic.vercel.app/api/paystack/callback).
 * Verifies the transaction reference and redirects back to the originating page or dashboard.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const reference = searchParams.get("reference") || searchParams.get("trxref");
  const returnTo = searchParams.get("returnTo") || "/dashboard";
  const safeReturn = returnTo.startsWith("/") ? returnTo : "/dashboard";

  if (reference) {
    try {
      const result = await verifyPaystackTransaction(reference);
      if (result.verified) {
        await markReferencePaid(reference);
      }
      const target = new URL(safeReturn, origin);
      target.searchParams.set("reference", reference);
      target.searchParams.set("payment", result.verified ? "success" : "failed");
      return NextResponse.redirect(target);
    } catch {
      const target = new URL(safeReturn, origin);
      target.searchParams.set("payment", "error");
      return NextResponse.redirect(target);
    }
  }

  return NextResponse.redirect(new URL(safeReturn, origin));
}
