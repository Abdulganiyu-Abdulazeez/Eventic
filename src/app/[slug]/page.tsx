import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getEventBySlug } from "@/lib/store";
import { toPublicEventBundle } from "@/lib/security";
import { PublicEventSite } from "@/components/event/PublicEventSite";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const bundle = await getEventBySlug(slug);
  if (!bundle || !bundle.event.isPublished) {
    return { title: "Event Not Found — Eventic" };
  }
  return {
    title: `${bundle.event.title} (${bundle.event.hashtag}) — Eventic`,
    description: `${bundle.event.subtitle} at ${bundle.event.venueName}, ${bundle.event.city}. Book your slot, explore the gift registry, send cash gifts, or book your event outfit.`,
  };
}

export default async function HashtagPublicEventPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const bundle = await getEventBySlug(slug);

  if (!bundle || !bundle.event.isPublished) {
    notFound();
  }

  return <PublicEventSite initialBundle={toPublicEventBundle(bundle)} />;
}
