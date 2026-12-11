import { NextResponse } from "next/server";
import { canManageEvent, isEventOwner, requireHostApi } from "@/lib/auth";
import { getTierEntitlements } from "@/lib/plan-tiers";
import {
  addEventCoordinator,
  getEventBySlug,
  listEventCoordinators,
  removeEventCoordinator,
} from "@/lib/store";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const auth = await requireHostApi();
  if (!auth.allowed || !auth.session) {
    return NextResponse.json(
      { error: auth.reason || "Authentication required." },
      { status: 401 }
    );
  }

  const { slug } = await context.params;
  const bundle = await getEventBySlug(slug);
  if (!bundle) {
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  }
  if (!canManageEvent(auth.session, bundle.event)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const coordinators = await listEventCoordinators(slug);
  return NextResponse.json({
    coordinators,
    isOwner: isEventOwner(auth.session, bundle.event),
    canInviteCoordinators: getTierEntitlements(bundle.event.planTier).canInviteCoordinators,
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const auth = await requireHostApi();
  if (!auth.allowed || !auth.session) {
    return NextResponse.json(
      { error: auth.reason || "Authentication required." },
      { status: 401 }
    );
  }

  try {
    const { slug } = await context.params;
    const bundle = await getEventBySlug(slug);
    if (!bundle) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }
    if (!isEventOwner(auth.session, bundle.event)) {
      return NextResponse.json(
        { error: "Only the main event owner can invite dashboard coordinators." },
        { status: 403 }
      );
    }

    const entitlements = getTierEntitlements(bundle.event.planTier);
    if (!entitlements.canInviteCoordinators) {
      return NextResponse.json(
        {
          error:
            "Only 1 user is allowed on your current plan. Upgrade to Grand to invite family members or planners to this dashboard.",
          upgradeRequired: "grand",
        },
        { status: 403 }
      );
    }

    const body = await request.json();
    const email = String(body.email || "").trim().toLowerCase();
    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "Enter a valid email address." },
        { status: 400 }
      );
    }

    if (email === auth.session.email.trim().toLowerCase()) {
      return NextResponse.json(
        { error: "You already own this event dashboard." },
        { status: 400 }
      );
    }

    const coordinator = await addEventCoordinator(slug, {
      email,
      fullName: body.fullName ? String(body.fullName) : undefined,
      role: body.role ? String(body.role) : "coordinator",
      addedByEmail: auth.session.email,
    });

    return NextResponse.json({ coordinator }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Could not add coordinator.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const auth = await requireHostApi();
  if (!auth.allowed || !auth.session) {
    return NextResponse.json(
      { error: auth.reason || "Authentication required." },
      { status: 401 }
    );
  }

  try {
    const { slug } = await context.params;
    const bundle = await getEventBySlug(slug);
    if (!bundle) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }
    if (!isEventOwner(auth.session, bundle.event)) {
      return NextResponse.json(
        { error: "Only the main event owner can remove coordinators." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing coordinator id." }, { status: 400 });
    }

    const ok = await removeEventCoordinator(slug, id);
    if (!ok) {
      return NextResponse.json({ error: "Coordinator not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Could not remove coordinator.",
      },
      { status: 500 }
    );
  }
}
