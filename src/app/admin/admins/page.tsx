import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import {
  getPlatformSettings,
  listAdminAccounts,
  listDiscountCodes,
  listEvents,
  listHostAccounts,
} from "@/lib/store";
import { AdminConsoleClient } from "@/components/admin/AdminConsoleClient";

export const dynamic = "force-dynamic";

/**
 * Dedicated /admin/admins route opening directly to the Manage Admins console.
 * Strictly protected to authenticated admins only.
 */
export default async function ManageAdminsPage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/admin/login");
  }
  if (session.role !== "admin") {
    redirect("/dashboard");
  }

  const [events, hosts, settings, discountCodes, admins] = await Promise.all([
    listEvents(),
    listHostAccounts(),
    getPlatformSettings(),
    listDiscountCodes(),
    listAdminAccounts(),
  ]);

  return (
    <AdminConsoleClient
      initialEvents={events}
      initialHosts={hosts}
      initialSettings={settings}
      initialDiscountCodes={discountCodes}
      initialAdmins={admins}
      initialTab="admins"
    />
  );
}
