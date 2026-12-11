import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import {
  getPlatformSettings,
  listAdminAccounts,
  listDiscountCodes,
  listEvents,
  listHostAccounts,
  listStoryMusic,
} from "@/lib/store";
import { AdminConsoleClient } from "@/components/admin/AdminConsoleClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/admin/login");
  }
  if (session.role !== "admin") {
    redirect("/dashboard");
  }

  const [events, hosts, settings, discountCodes, admins, storyMusic] =
    await Promise.all([
      listEvents(),
      listHostAccounts(),
      getPlatformSettings(),
      listDiscountCodes(),
      listAdminAccounts(),
      listStoryMusic({ includeInactive: true }),
    ]);

  return (
    <AdminConsoleClient
      initialEvents={events}
      initialHosts={hosts}
      initialSettings={settings}
      initialDiscountCodes={discountCodes}
      initialAdmins={admins}
      initialStoryMusic={storyMusic}
    />
  );
}
