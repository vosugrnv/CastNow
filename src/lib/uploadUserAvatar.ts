import { readLocalImageArrayBuffer } from "./readLocalImageBytes";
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
  const body = await readLocalImageArrayBuffer(localImageUri);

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

/** Ảnh album hồ sơ công việc Partner — bucket `avatars`, path `{uid}/portfolio/{unique}.{ext}`. */
export async function uploadPartnerPortfolioImage(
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
  const unique = `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  const path = `${authUid.trim()}/portfolio/${unique}.${ext}`;
  const body = await readLocalImageArrayBuffer(localImageUri);

  const { error } = await supabase.storage.from(AVATAR_BUCKET).upload(path, body, {
    contentType,
    upsert: false,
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

/** Ảnh chân dung đăng ký Partner — bucket `avatars`, path `{uid}/partner_portrait.*`. */
export async function uploadPartnerRegistrationAsset(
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
  const path = `${authUid.trim()}/partner_portrait.${ext}`;
  const body = await readLocalImageArrayBuffer(localImageUri);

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
