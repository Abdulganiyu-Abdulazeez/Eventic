import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import {
  createStoryMusicTrack,
  deleteStoryMusicTrack,
  listStoryMusic,
  updateStoryMusicTrack,
} from "@/lib/store";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.allowed) {
    return NextResponse.json({ error: auth.reason || "Admin access only." }, { status: 403 });
  }
  const tracks = await listStoryMusic({ includeInactive: true });
  return NextResponse.json({ tracks });
}

export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.allowed || !auth.session) {
    return NextResponse.json({ error: auth.reason || "Admin access only." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const title = String(body.title || "").trim();
    const artist = String(body.artist || "").trim();
    const category = String(body.category || "Wedding").trim();
    const audioUrl = String(body.audioUrl || "").trim();
    const durationLabel = body.durationLabel ? String(body.durationLabel).trim() : null;
    const popularityRank =
      body.popularityRank === undefined || body.popularityRank === null || body.popularityRank === ""
        ? null
        : Math.max(1, Math.round(Number(body.popularityRank)) || 1);
    const moodTags = Array.isArray(body.moodTags)
      ? body.moodTags.map((t: unknown) => String(t).trim()).filter(Boolean)
      : String(body.moodTags || "")
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean);

    if (!title || !audioUrl) {
      return NextResponse.json(
        { error: "Song title and uploaded audio file (or URL) are required." },
        { status: 400 }
      );
    }

    const track = await createStoryMusicTrack({
      title,
      artist,
      category,
      moodTags,
      audioUrl,
      durationLabel,
      popularityRank,
      isActive: body.isActive ?? true,
      createdByEmail: auth.session.email,
    });

    return NextResponse.json({ track }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not upload track." },
      { status: 400 }
    );
  }
}

export async function PATCH(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.allowed) {
    return NextResponse.json({ error: auth.reason || "Admin access only." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const id = String(body.id || "").trim();
    if (!id) {
      return NextResponse.json({ error: "Track ID is required." }, { status: 400 });
    }

    const updated = await updateStoryMusicTrack(id, {
      title: body.title,
      artist: body.artist,
      category: body.category,
      moodTags: body.moodTags,
      audioUrl: body.audioUrl,
      durationLabel: body.durationLabel,
      popularityRank:
        body.popularityRank === undefined
          ? undefined
          : body.popularityRank === null || body.popularityRank === ""
          ? null
          : Math.max(1, Math.round(Number(body.popularityRank)) || 1),
      isActive: body.isActive,
    });

    if (!updated) {
      return NextResponse.json({ error: "Track not found." }, { status: 404 });
    }
    return NextResponse.json({ track: updated });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not update track." },
      { status: 400 }
    );
  }
}

export async function DELETE(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.allowed) {
    return NextResponse.json({ error: auth.reason || "Admin access only." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Track ID is required." }, { status: 400 });
  }

  const ok = await deleteStoryMusicTrack(id);
  if (!ok) {
    return NextResponse.json({ error: "Track not found." }, { status: 404 });
  }
  return NextResponse.json({ deleted: true });
}
