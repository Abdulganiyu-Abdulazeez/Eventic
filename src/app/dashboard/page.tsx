import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import {
  getPlatformSettings,
  listEventsForSession,
  listPendingPaymentTransactionsForHost,
} from "@/lib/store";
import { reconcileHostPendingPayments } from "@/lib/payment-recovery";
import { HostDashboardOverviewClient } from "@/components/dashboard/HostDashboardOverviewClient";

export const dynamic = "force-dynamic";

export default async function DashboardOverviewPage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login?next=/dashboard");
  }

  // Automatically double-check any pending/verifying event payments for this host
  // directly against Paystack so a dropped browser/network never loses paid events!
  const reconciliation = await reconcileHostPendingPayments(session).catch(() => ({
    checked: 0,
    recovered: [] as Array<{ reference: string; slug?: string }>,
    stillPending: [],
  }));

  const [bundles, settings, pendingTransactions] = await Promise.all([
    listEventsForSession(session),
    getPlatformSettings(),
    listPendingPaymentTransactionsForHost(session.userId),
  ]);

  const recoveredSlugs = reconciliation.recovered
    .map((r) => r.slug)
    .filter((s): s is string => Boolean(s));

  return (
    <HostDashboardOverviewClient
      session={session}
      initialBundles={bundles}
      settings={settings}
      initialPendingTransactions={pendingTransactions}
      initialRecoveredSlugs={recoveredSlugs}
    />
  );
}
