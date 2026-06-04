#!/usr/bin/env node
/**
 * Duyệt (approve) một đơn đăng ký đối tác — gọi RPC giống app admin.
 *
 * Cách dùng (thư mục gốc repo):
 *   node scripts/approve-partner-application-test.mjs PARTNER_APPLICATION_UUID
 *   node scripts/approve-partner-application-test.mjs PARTNER_APPLICATION_UUID ADMIN_PROFILE_UUID
 *
 * .env:
 *   EXPO_PUBLIC_SUPABASE_URL (hoặc SUPABASE_URL)
 *   SUPABASE_SERVICE_ROLE_KEY — khuyên dùng: script tự tìm một profile role = admin.
 *   Hoặc không có service role: đặt TEST_PARTNER_REVIEW_ADMIN_ID=<uuid admin> (bắt buộc khi chỉ có anon).
 *
 * Không commit service role key lên git.
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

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

const env = loadDotEnv();
const url = (
  process.env.SUPABASE_URL ??
  process.env.EXPO_PUBLIC_SUPABASE_URL ??
  env.EXPO_PUBLIC_SUPABASE_URL ??
  ""
)
  .trim()
  .replace(/\/$/, "");

const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
const anonKey = (
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ??
  process.env.SUPABASE_ANON_KEY ??
  env.EXPO_PUBLIC_SUPABASE_ANON_KEY ??
  ""
).trim();

const applicationId = (process.argv[2] ?? "").trim();
const adminArg = (process.argv[3] ?? "").trim();
const adminFromEnv = (
  process.env.TEST_PARTNER_REVIEW_ADMIN_ID ??
  env.TEST_PARTNER_REVIEW_ADMIN_ID ??
  ""
).trim();

const uuidRe =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

if (!applicationId || !uuidRe.test(applicationId)) {
  console.error("Usage: node scripts/approve-partner-application-test.mjs <partner_application_uuid> [admin_profile_uuid]");
  console.error("Example: node scripts/approve-partner-application-test.mjs a1b2c3d4-...");
  process.exit(1);
}

if (!url || !url.includes("supabase.co")) {
  console.error("Missing EXPO_PUBLIC_SUPABASE_URL or SUPABASE_URL in .env / environment.");
  process.exit(1);
}

async function resolveAdminId() {
  const explicit = adminArg || adminFromEnv;
  if (explicit) {
    if (!uuidRe.test(explicit)) {
      console.error("Invalid admin UUID:", explicit);
      process.exit(1);
    }
    return explicit;
  }
  if (!serviceKey) {
    console.error(
      "Need either SUPABASE_SERVICE_ROLE_KEY in .env (to auto-pick an admin) or pass admin UUID as 2nd arg / TEST_PARTNER_REVIEW_ADMIN_ID.",
    );
    process.exit(1);
  }
  const adminClient = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await adminClient
    .from("profiles")
    .select("id")
    .eq("role", "admin")
    .limit(1)
    .maybeSingle();
  if (error) {
    console.error("Could not query admin profile:", error.message);
    process.exit(1);
  }
  if (!data?.id) {
    console.error("No profile with role = admin found. Promote one user to admin in SQL, or pass admin UUID.");
    process.exit(1);
  }
  return data.id;
}

const adminId = await resolveAdminId();
const keyForRpc = serviceKey || anonKey;
if (!keyForRpc) {
  console.error("Missing SUPABASE_SERVICE_ROLE_KEY or EXPO_PUBLIC_SUPABASE_ANON_KEY.");
  process.exit(1);
}

const supabase = createClient(url, keyForRpc, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { error } = await supabase.rpc("app_review_partner_application", {
  p_admin_id: adminId,
  p_application_id: applicationId,
  p_approve: true,
  p_rejection_reason: null,
});

if (error) {
  console.error("RPC failed:", error.message);
  process.exit(1);
}

console.log("OK — approved partner application:", applicationId);
console.log("Reviewer (admin profile id):", adminId);
