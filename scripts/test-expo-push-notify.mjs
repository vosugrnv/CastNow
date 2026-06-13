#!/usr/bin/env node
/**
 * Gọi Edge Function `expo-push-notify` để test push (máy thật đã có `profiles.push_token`).
 *
 * Cách dùng (trong thư mục gốc repo) — dán UUID thật (cột id trong profiles), KHÔNG bọc < >:
 *   node scripts/test-expo-push-notify.mjs YOUR_UUID_HERE
 *
 * Đọc từ .env: NOTIFY_PUSH_WEBHOOK_SECRET, EXPO_PUBLIC_SUPABASE_URL
 * Hoặc export sẵn: NOTIFY_PUSH_WEBHOOK_SECRET, SUPABASE_URL (https://xxx.supabase.co)
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");

function loadDotEnv() {
  const p = resolve(root, ".env");
  if (!existsSync(p)) return {};
  const raw = readFileSync(p, "utf8");
  const out = {};
  for (const line of raw.split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i <= 0) continue;
    const k = t.slice(0, i).trim();
    let v = t.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    out[k] = v;
  }
  return out;
}

const envFile = loadDotEnv();
const secret =
  process.env.NOTIFY_PUSH_WEBHOOK_SECRET ?? envFile.NOTIFY_PUSH_WEBHOOK_SECRET ?? "";
const baseUrl = (
  process.env.SUPABASE_URL ??
  process.env.EXPO_PUBLIC_SUPABASE_URL ??
  envFile.EXPO_PUBLIC_SUPABASE_URL ??
  ""
)
  .trim()
  .replace(/\/$/, "");

const targetUserId = (process.argv[2] ?? "").trim();

if (!targetUserId) {
  console.error("Usage: node scripts/test-expo-push-notify.mjs YOUR_UUID");
  console.error("Example: node scripts/test-expo-push-notify.mjs a1b2c3d4-e5f6-7890-abcd-ef1234567890");
  console.error("Do not use <angle brackets> in zsh — < and > are shell redirection.");
  process.exit(1);
}

if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(targetUserId)) {
  console.error("Invalid UUID:", targetUserId);
  const looksLikePlaceholder =
    /UUID_|YOUR_UUID|PASTE_|bảng_profiles|TRONG|CỘT|angle|example/i.test(targetUserId) ||
    targetUserId.includes("…");
  if (looksLikePlaceholder) {
    console.error("");
    console.error("Bạn đang dán chữ mẫu hướng dẫn — cần UUID thật từ Supabase:");
    console.error("  Dashboard → Table Editor → bảng profiles → cột id → Copy (dạng xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx).");
    console.error("Ví dụ lệnh (thay bằng id thật của bạn):");
    console.error("  npm run test:expo-push-notify -- a1b2c3d4-e5f6-4789-a012-ef1234567890");
    console.error("");
  }
  process.exit(1);
}

if (!secret) {
  console.error("Missing NOTIFY_PUSH_WEBHOOK_SECRET (.env or env).");
  process.exit(1);
}

if (!baseUrl || !baseUrl.includes("supabase.co")) {
  console.error("Missing EXPO_PUBLIC_SUPABASE_URL or SUPABASE_URL (.env or env).");
  process.exit(1);
}

const url = `${baseUrl}/functions/v1/expo-push-notify`;
const title = process.argv[3]?.trim() || "Test CastNow";
const body = process.argv[4]?.trim() || "Push từ script Node";

const payload = {
  type: "INSERT",
  table: "app_notifications",
  schema: "public",
  record: {
    id: randomUUID(),
    target_user_id: targetUserId,
    title,
    body,
    event_type: "test.node",
    payload: {},
  },
};

const res = await fetch(url, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "x-castnow-notify-secret": secret,
  },
  body: JSON.stringify(payload),
});

const text = await res.text();
let json;
try {
  json = JSON.parse(text);
} catch {
  json = text;
}

console.log("HTTP", res.status);
console.log(typeof json === "string" ? json : JSON.stringify(json, null, 2));

if (
  json &&
  typeof json === "object" &&
  json.skipped === "no_push_token"
) {
  console.error(
    "\n→ profiles.id này không có push_token. Dùng đúng UUID của dòng profiles có ExponentPushToken[...] (Table Editor), không dùng UUID ví dụ trong tài liệu.\n",
  );
}

/** Expo trả `data` là object (1 tin) hoặc mảng (nhiều tin). */
function expoFirstData(expo) {
  if (!expo || typeof expo !== "object" || expo.data === undefined) return null;
  const d = expo.data;
  if (Array.isArray(d)) return d[0] ?? null;
  if (typeof d === "object") return d;
  return null;
}

const first = json && typeof json === "object" ? expoFirstData(json.expo) : null;
if (first && first.status === "error") {
  console.error("\n→ Expo từ chối / lỗi gửi:", first.message ?? first, "\n");
  process.exit(1);
}

if (
  json &&
  typeof json === "object" &&
  json.ok === true &&
  first &&
  first.status === "ok"
) {
  console.log(`
→ Expo đã nhận tin (ok). Nếu máy thật KHÔNG thấy thông báo, kiểm tra:

  1) Đúng máy + đúng user: mở CastNow trên máy đó → đăng nhập đúng tài khoản có UUID vừa test → Cài đặt → Thông báo → bật hết cho CastNow (Android: không tắt «tiết kiệm pin» chặn nền nếu cần).

  2) Token trong DB phải là của bản cài hiện tại: sau khi cài APK mới / gỡ app / đổi máy → đăng nhập lại → Supabase Table Editor → profiles → dòng user đó → push_token phải là ExponentPushToken[...] và thay đổi khi đăng nhập lại.

  3) Android: FCM V1 (Service Account JSON) đã upload lên expo.dev → Credentials (com.castnow)? Xem scripts/HUONG_DAN_EXPO_PUSH.txt mục 5.

  4) Thử khóa màn hình vài giây; tắt «Không làm phiền»; mở app nền rồi gửi lại test.

  5) Gửi thử từ https://expo.dev/notifications (dán push_token từ DB) để tách lỗi Expo vs lỗi Edge.
`);
}

if (!res.ok) {
  process.exit(1);
}
