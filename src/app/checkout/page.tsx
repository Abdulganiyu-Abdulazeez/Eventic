import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/**
 * Primary event setup now lives inside the Host Dashboard modal (/dashboard?setup=1).
 * Preserves any ?plan= or Paystack ?reference=/trxref= params seamlessly.
 */
export default async function CheckoutRedirectPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const target = new URLSearchParams();
  target.set("setup", "1");

  const plan = typeof params.plan === "string" ? params.plan : undefined;
  if (plan) target.set("plan", plan);

  const ref =
    (typeof params.reference === "string" && params.reference) ||
    (typeof params.trxref === "string" && params.trxref) ||
    undefined;
  if (ref) {
    target.set("reference", ref);
    target.delete("setup");
  }

  redirect(`/dashboard?${target.toString()}`);
}
