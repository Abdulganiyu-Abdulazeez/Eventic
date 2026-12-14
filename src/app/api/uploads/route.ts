import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/admin";
import { requireHostApi } from "@/lib/auth";
import { isSupabaseAuthMode } from "@/lib/security";

const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

const ALLOWED_AUDIO_TYPES: Record<string, string> = {
  "audio/mpeg": ".mp3",
  "audio/mp3": ".mp3",
  "audio/mp4": ".m4a",
  "audio/x-m4a": ".m4a",
  "audio/wav": ".wav",
  "audio/x-wav": ".wav",
  "audio/ogg": ".ogg",
  "audio/aac": ".aac",
  "audio/webm": ".webm",
};

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB
const MAX_AUDIO_BYTES = 15 * 1024 * 1024; // 15MB

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided." }, { status: 400 });
    }

    const imageExt = ALLOWED_IMAGE_TYPES[file.type];
    const audioExt = ALLOWED_AUDIO_TYPES[file.type];
    const isAudio = !imageExt && Boolean(audioExt);
    const ext = imageExt || audioExt;

    if (!ext) {
      return NextResponse.json(
        {
          error:
            "Unsupported format. Upload JPG/PNG/WebP/GIF images or MP3/M4A/WAV/OGG audio.",
        },
        { status: 400 }
      );
    }

    // Guests may upload gift photos; audio (event music) is host-only.
    if (isAudio) {
      const auth = await requireHostApi();
      if (!auth.allowed) {
        return NextResponse.json(
          { error: "Sign in as the event host to upload music." },
          { status: 401 }
        );
      }
    }

    // Content type is derived from the allowlist, never from the file name.
    const contentType = file.type;

    const limit = isAudio ? MAX_AUDIO_BYTES : MAX_IMAGE_BYTES;
    if (file.size > limit) {
      return NextResponse.json(
        {
          error: isAudio
            ? "Audio file is too large. Maximum size is 15MB."
            : "Image is too large. Maximum size is 5MB.",
        },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const prefix = isAudio ? "music" : "gift";
    const filename = `${prefix}-${Date.now()}-${crypto.randomBytes(5).toString("hex")}${ext}`;
    const storagePath = isAudio ? `music/${filename}` : filename;

    // If Supabase is configured, upload to the event-uploads bucket under a fresh
    // random name (never upsert, so existing files can't be overwritten).
    const supabase = createServiceClient() ?? (await createClient());
    if (supabase && isSupabaseAuthMode()) {
      const { error } = await supabase.storage
        .from("event-uploads")
        .upload(storagePath, buffer, { contentType, upsert: false });

      if (error) {
        return NextResponse.json(
          { error: "Upload failed. Please try again." },
          { status: 502 }
        );
      }
      const { data } = supabase.storage.from("event-uploads").getPublicUrl(storagePath);
      return NextResponse.json({ url: data.publicUrl }, { status: 201 });
    }

    // Local persistence fallback for dev mode
    const uploadDir = path.join(process.cwd(), "public", "uploads");
    await fs.mkdir(uploadDir, { recursive: true });
    await fs.writeFile(path.join(uploadDir, filename), buffer);

    return NextResponse.json({ url: `/uploads/${filename}` }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "File upload failed." },
      { status: 500 }
    );
  }
}
