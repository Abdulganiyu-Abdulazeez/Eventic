import { NextResponse } from "next/server";
import { canManageEvent, requireHostApi } from "@/lib/auth";
import { addRsvp, getEventBySlug, toggleRsvpCheckIn } from "@/lib/store";

// Public guest slot reservation — NO authentication required
export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const body = await request.json();

    if (!body.guestName?.trim() || !body.guestPhone?.trim()) {
      return NextResponse.json(
        { error: "Full name and phone number are required to book a slot." },
        { status: 400 }
      );
    }

    const bundle = await getEventBySlug(slug);
    if (!bundle) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }
    if (bundle.event.enableRsvp === false) {
      return NextResponse.json(
        { error: "RSVP reservations are currently paused for this event." },
        { status: 403 }
      );
    }

    const requestedSeats = Math.max(1, Number(body.guestsCount) || 1);
    const currentSeats = bundle.rsvps.reduce((sum, r) => sum + (r.guestsCount || 1), 0);
    if (bundle.event.guestCapacity > 0 && currentSeats + requestedSeats > bundle.event.guestCapacity) {
      return NextResponse.json(
        {
          error: `This event has reached its ${bundle.event.guestCapacity.toLocaleString()} guest seat capacity.`,
        },
        { status: 409 }
      );
    }

    const rsvp = await addRsvp(slug, {
      guestName: body.guestName,
      guestEmail: body.guestEmail,
      guestPhone: body.guestPhone,
      guestsCount: requestedSeats,
      partySide: body.partySide || "General Guest",
      dietaryOrNote: body.dietaryOrNote,
    });

    if (!rsvp) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }

    return NextResponse.json({ rsvp }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to submit RSVP." },
      { status: 500 }
    );
  }
}

// Host door check-in toggle — Host authentication required
export async function PATCH(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const auth = await requireHostApi();
  if (!auth.allowed || !auth.session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const { slug } = await context.params;
    const bundle = await getEventBySlug(slug);
    if (!bundle) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }
    if (!canManageEvent(auth.session, bundle.event)) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    const body = await request.json();
    if (!body.rsvpId) {
      return NextResponse.json({ error: "rsvpId is required." }, { status: 400 });
    }
    const rsvp = await toggleRsvpCheckIn(slug, body.rsvpId);
    if (!rsvp) {
      return NextResponse.json({ error: "RSVP not found." }, { status: 404 });
    }
    return NextResponse.json({ rsvp });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to toggle check-in." },
      { status: 500 }
    );
  }
}
