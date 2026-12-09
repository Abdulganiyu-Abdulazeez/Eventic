import { notFound, redirect } from "next/navigation";
import { canManageEvent, getCurrentSession } from "@/lib/auth";
import { getEventBySlug } from "@/lib/store";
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

  const bundle = await getEventBySlug(slug);
  if (!bundle) {
    notFound();
  }

  if (!canManageEvent(session, bundle.event)) {
    redirect("/dashboard");
  }

  return <EventDashboardClient initialBundle={bundle} />;
}
