import { isSupabaseConfigured, supabase } from "./supabase";

const AVATAR_BUCKET = "avatars";

function guessAvatarMime(uri: string, mimeHint?: string | null): { ext: string; contentType: string } {
  const m = (mimeHint ?? "").toLowerCase();
  if (m.includes("png")) return { ext: "png", contentType: "image/png" };
  if (m.includes("webp")) return { ext: "webp", contentType: "image/webp" };
  const u = uri.toLowerCase();
  if (u.endsWith(".png")) return { ext: "png", contentType: "image/png" };
  if (u.endsWith(".webp")) return { ext: "webp", contentType: "image/webp" };
  return { ext: "jpg", contentType: "image/jpeg" };
}

async function arrayBufferFromLocalImageUri(uri: string): Promise<ArrayBuffer> {
  const res = await fetch(uri);
  if (!res.ok) {
    throw new Error(`Không đọc được file ảnh (${res.status}).`);
  }
  return res.arrayBuffer();
}

/** Upload bucket public `avatars` — path `{authUid}/avatar.{ext}`, upsert. */
export async function uploadUserAvatar(
  authUid: string,
  localImageUri: string,
  mimeHint?: string | null,
): Promise<string> {
  if (!authUid.trim()) {
    throw new Error("missing_user_id");
  }
  if (!isSupabaseConfigured) {
    throw new Error("Supabase chưa cấu hình (thiếu EXPO_PUBLIC_SUPABASE_*).");
  }

  const { ext, contentType } = guessAvatarMime(localImageUri, mimeHint);
  const path = `${authUid}/avatar.${ext}`;
  const body = await arrayBufferFromLocalImageUri(localImageUri);

  const { error } = await supabase.storage.from(AVATAR_BUCKET).upload(path, body, {
    contentType,
    upsert: true,
  });

  if (error) {
    throw new Error(error.message || "upload_failed");
  }

  const { data } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path);
  if (!data?.publicUrl) {
    throw new Error("Không lấy được URL ảnh sau khi tải lên.");
  }
  return data.publicUrl;
}

/** Ảnh hồ sơ đăng ký Partner (chân dung / CCCD) — cùng bucket `avatars`, path `{uid}/partner_{kind}.*`. */
export async function uploadPartnerRegistrationAsset(
  authUid: string,
  localImageUri: string,
  kind: "portrait" | "id_card",
  mimeHint?: string | null,
): Promise<string> {
  if (!authUid.trim()) {
    throw new Error("missing_user_id");
  }
  if (!isSupabaseConfigured) {
    throw new Error("Supabase chưa cấu hình (thiếu EXPO_PUBLIC_SUPABASE_*).");
  }

  const { ext, contentType } = guessAvatarMime(localImageUri, mimeHint);
  const suffix = kind === "portrait" ? "portrait" : "id_card";
  const path = `${authUid.trim()}/partner_${suffix}.${ext}`;
  const body = await arrayBufferFromLocalImageUri(localImageUri);

  const { error } = await supabase.storage.from(AVATAR_BUCKET).upload(path, body, {
    contentType,
    upsert: true,
  });

  if (error) {
    throw new Error(error.message || "upload_failed");
  }

  const { data } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path);
  if (!data?.publicUrl) {
    throw new Error("Không lấy được URL ảnh sau khi tải lên.");
  }
  return data.publicUrl;
}
