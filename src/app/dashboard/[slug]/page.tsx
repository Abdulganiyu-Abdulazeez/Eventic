import { notFound, redirect } from "next/navigation";
import { canManageEvent, getCurrentSession, isEventOwner } from "@/lib/auth";
import { getEventBySlug, getPlatformSettings } from "@/lib/store";
import { EventDashboardClient } from "@/components/dashboard/EventDashboardClient";

export const dynamic = "force-dynamic";

export default async function EventDashboardPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const session = await getCurrentSession();
  if (!session) {
    redirect(`/login?next=${encodeURIComponent(`/dashboard/${slug}`)}`);
  }

  const [bundle, settings] = await Promise.all([
    getEventBySlug(slug),
    getPlatformSettings(),
  ]);
  if (!bundle) {
    notFound();
  }

  if (!canManageEvent(session, bundle.event)) {
    redirect("/dashboard");
  }

  return (
    <EventDashboardClient
      initialBundle={bundle}
      settings={settings}
      userEmail={session.email}
      isOwner={isEventOwner(session, bundle.event)}
    />
  );
}
