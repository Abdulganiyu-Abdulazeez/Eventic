import { NextResponse } from "next/server";
import { canManageEvent, getCurrentSession } from "@/lib/auth";
import { resolveDesign } from "@/lib/event-design";
import { addDua, getEventBySlug, updateDua } from "@/lib/store";

const MAX_MESSAGE = 400;
const MAX_PER_EVENT = 1000;

// Guests leave a dua, prayer or blessing. No account needed.
export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const body = await request.json();
    const guestName = String(body.guestName || "").trim().slice(0, 80);
    const message = String(body.message || "").trim();

    if (!guestName || !message) {
      return NextResponse.json({ error: "Add your name and a message." }, { status: 400 });
    }
    if (message.length > MAX_MESSAGE) {
      return NextResponse.json(
        { error: `Keep it under ${MAX_MESSAGE} characters.` },
        { status: 400 }
      );
    }

    const bundle = await getEventBySlug(slug);
    if (!bundle || !bundle.event.isPublished) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }
    if (!resolveDesign(bundle.event).enableDuas) {
      return NextResponse.json({ error: "The hosts have closed this wall." }, { status: 403 });
    }
    if ((bundle.duas?.length ?? 0) >= MAX_PER_EVENT) {
      return NextResponse.json({ error: "This wall is full." }, { status: 409 });
    }

    const dua = await addDua(bundle.event.slug, {
      guestName,
      message,
      isAnonymous: Boolean(body.isAnonymous),
    });
    if (!dua) return NextResponse.json({ error: "Event not found." }, { status: 404 });
    return NextResponse.json(
      { dua: { ...dua, guestName: dua.isAnonymous ? "" : dua.guestName } },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not save your message." },
      { status: 500 }
    );
  }
}

// "ameen" is open to guests. Hiding, showing and deleting are for the hosts.
export async function PATCH(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const body = await request.json();
    const action = body.action as "ameen" | "hide" | "show" | "delete";
    if (!body.duaId || !["ameen", "hide", "show", "delete"].includes(action)) {
      return NextResponse.json({ error: "Unknown request." }, { status: 400 });
    }

    const bundle = await getEventBySlug(slug);
    if (!bundle) return NextResponse.json({ error: "Event not found." }, { status: 404 });

    if (action === "ameen") {
      const target = bundle.duas?.find((d) => d.id === body.duaId);
      if (!bundle.event.isPublished || !target || target.isHidden) {
        return NextResponse.json({ error: "Message not found." }, { status: 404 });
      }
    } else {
      const session = await getCurrentSession();
      if (!canManageEvent(session, bundle.event)) {
        return NextResponse.json({ error: "Forbidden." }, { status: 403 });
      }
    }

    const dua = await updateDua(bundle.event.slug, String(body.duaId), action);
    if (!dua) return NextResponse.json({ error: "Message not found." }, { status: 404 });
    return NextResponse.json({ id: dua.id, ameenCount: dua.ameenCount, isHidden: dua.isHidden });
  } catch {
    return NextResponse.json({ error: "Could not update this message." }, { status: 500 });
  }
}
