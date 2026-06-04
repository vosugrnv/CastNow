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

if (!res.ok) {
  process.exit(1);
}
