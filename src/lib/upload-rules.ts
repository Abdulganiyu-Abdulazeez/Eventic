/** What may be uploaded, shared by the browser, both upload endpoints and the storage bucket. */
const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

const AUDIO_TYPES: Record<string, string> = {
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

export const MAX_IMAGE_MB = 5;
export const MAX_AUDIO_MB = 20;

/** Some browsers leave the type empty, so fall back to the file's extension. */
export function uploadType(file: { name: string; type: string }): string {
  if (file.type) return file.type;
  const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
  if (ext === ".jpeg") return "image/jpeg";
  return Object.entries({ ...IMAGE_TYPES, ...AUDIO_TYPES }).find(([, e]) => e === ext)?.[0] ?? "";
}

export type UploadCheck =
  | { ok: true; isAudio: boolean; ext: string }
  | { ok: false; error: string };

export function checkUpload(type: string, size: number): UploadCheck {
  const isAudio = Object.hasOwn(AUDIO_TYPES, type);
  if (!isAudio && !Object.hasOwn(IMAGE_TYPES, type)) {
    return {
      ok: false,
      error: "Unsupported format. Upload JPG/PNG/WebP/GIF images or MP3/M4A/WAV/OGG audio.",
    };
  }
  const max = isAudio ? MAX_AUDIO_MB : MAX_IMAGE_MB;
  if (!Number.isFinite(size) || size <= 0) return { ok: false, error: "That file is empty." };
  if (size > max * 1024 * 1024) {
    return {
      ok: false,
      error: `${isAudio ? "Audio file" : "Image"} is too large. Maximum size is ${max}MB.`,
    };
  }
  return { ok: true, isAudio, ext: isAudio ? AUDIO_TYPES[type] : IMAGE_TYPES[type] };
}
