import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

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
    const audioExt =
      ALLOWED_AUDIO_TYPES[file.type] ||
      (/\.(mp3|m4a|wav|ogg|aac)$/i.test(file.name)
        ? path.extname(file.name).toLowerCase()
        : undefined);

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

    // If Supabase is configured, upload directly to the event-uploads storage bucket
    const supabase = await createClient();
    if (supabase) {
      const { error } = await supabase.storage
        .from("event-uploads")
        .upload(storagePath, buffer, {
          contentType: file.type || (isAudio ? "audio/mpeg" : "image/jpeg"),
          upsert: true,
        });

      if (!error) {
        const { data } = supabase.storage
          .from("event-uploads")
          .getPublicUrl(storagePath);
        return NextResponse.json({ url: data.publicUrl }, { status: 201 });
      }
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
