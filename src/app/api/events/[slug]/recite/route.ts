import { NextResponse } from "next/server";
import { isKnownPrayer } from "@/lib/event-design";
import { addRecitations, getEventBySlug } from "@/lib/store";

/** More than this in one bundle is not somebody tapping. */
const MAX_AT_ONCE = 100;

// Guests count each time they say one of the duas on the page. No account needed.
export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const body = await request.json();
    const prayerId = String(body.prayerId || "");
    const times = Math.min(MAX_AT_ONCE, Math.floor(Number(body.times)));
    if (!(times >= 1)) return NextResponse.json({ error: "Unknown request." }, { status: 400 });

    const bundle = await getEventBySlug(slug);
    if (!bundle || !bundle.event.isPublished) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }
    if (!isKnownPrayer(bundle.event, prayerId)) {
      return NextResponse.json({ error: "That is not on this page." }, { status: 404 });
    }
    const total = await addRecitations(bundle.event.slug, prayerId, times);
    if (total === null) {
      return NextResponse.json({ error: "Could not count that." }, { status: 503 });
    }
    return NextResponse.json({ total });
  } catch {
    return NextResponse.json({ error: "Could not count that." }, { status: 500 });
  }
}
