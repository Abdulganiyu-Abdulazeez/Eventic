import { createClient } from "@/lib/supabase/client";
import { checkUpload, uploadType } from "@/lib/upload-rules";

/** Uploads a picture or song from the browser and returns its public address. */
export async function uploadFile(file: File): Promise<string> {
  const type = uploadType(file);
  const check = checkUpload(type, file.size);
  if (!check.ok) throw new Error(check.error);
  const typed = file.type === type ? file : new File([file], file.name, { type });

  const signed = await fetch("/api/uploads/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type, size: file.size }),
  });
  const pass = await signed.json().catch(() => ({}));
  if (!signed.ok) throw new Error(pass.error || "Upload failed. Please try again.");

  const supabase = pass.direct ? createClient() : null;
  if (supabase) {
    const { error } = await supabase.storage
      .from("event-uploads")
      .uploadToSignedUrl(pass.path, pass.token, typed, { contentType: type });
    if (error) throw new Error("Upload failed. Check your connection and try again.");
    return pass.url;
  }

  const form = new FormData();
  form.append("file", typed);
  const res = await fetch("/api/uploads", { method: "POST", body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.url) throw new Error(data.error || "Upload failed. Please try again.");
  return data.url;
}
