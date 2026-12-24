import { parseTradition } from "@/lib/event-design";
import { NextResponse } from "next/server";
import { getCurrentSession, requireAdminApi } from "@/lib/auth";
import { createEvent, listEventsForSession } from "@/lib/store";

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const events = await listEventsForSession(session);
  return NextResponse.json({ events });
}

/**
 * Direct event creation is admin-only. Hosts launch events exclusively through
 * verified Paystack checkout (/api/paystack/*) or a 100% discount code
 * (/api/events/launch-with-discount), so a plan can never be created unpaid.
 */
export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.allowed || !auth.session) {
    return NextResponse.json(
      { error: "Launch your event through checkout to choose a plan." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();

    if (!body.title || !body.celebrantNames || !body.eventDate || !body.venueName || !body.city) {
      return NextResponse.json(
        { error: "Fill in title, celebrant names, event date, city, and venue." },
        { status: 400 }
      );
    }

    const bundle = await createEvent({
      title: body.title,
      subtitle: body.subtitle,
      celebrantNames: body.celebrantNames,
      eventType: body.eventType || "wedding",
      slug: body.slug,
      hashtag: body.hashtag,
      eventDate: body.eventDate,
      eventEndTime: body.eventEndTime,
      city: body.city,
      venueName: body.venueName,
      venueAddress: body.venueAddress || body.venueName,
      mapUrl: body.mapUrl,
      publicTransportDirections: body.publicTransportDirections,
      dressCodeNote: body.dressCodeNote,
      primaryColor: body.primaryColor,
      secondaryColor: body.secondaryColor,
      primaryColorName: body.primaryColorName,
      secondaryColorName: body.secondaryColorName,
      planTier: body.planTier || "royal",
      guestCapacity: body.guestCapacity,
      hostId: auth.session.userId,
      hostEmail: auth.session.email,
      hostPhone: body.hostPhone,
      bankDetails: body.bankDetails,
      contacts: body.contacts,
      paystackReference: body.paystackReference,
      tradition: parseTradition(body.tradition),
    });

    return NextResponse.json({ bundle }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create event." },
      { status: 500 }
    );
  }
}
