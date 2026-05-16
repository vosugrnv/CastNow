/**
 * Kiểm tra nhanh: URL + key trong .env có trỏ đúng project có schema CastNow không.
 * Chạy: npm run doctor:supabase
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const envPath = path.join(root, ".env");

function parseEnv(text) {
  const out = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (m) out[m[1]] = m[2].trim();
  }
  return out;
}

if (!fs.existsSync(envPath)) {
  console.error("Thiếu file .env — copy từ .env.example");
  process.exit(1);
}

const env = parseEnv(fs.readFileSync(envPath, "utf8"));
const url = env.EXPO_PUBLIC_SUPABASE_URL;
const key = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const schema = env.EXPO_PUBLIC_SUPABASE_SCHEMA || "public";

if (!url || !key) {
  console.error("Thiếu EXPO_PUBLIC_SUPABASE_URL hoặc EXPO_PUBLIC_SUPABASE_ANON_KEY trong .env");
  process.exit(1);
}

const base = url.replace(/\/$/, "");
const headers = {
  apikey: key,
  Authorization: `Bearer ${key}`,
  Accept: "application/json",
  "Accept-Profile": schema,
  "Content-Profile": schema,
};

async function get(path) {
  const res = await fetch(`${base}${path}`, { headers });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { res, json, text };
}

console.log("Project URL:", base);

const profiles = await get(`/rest/v1/profiles?select=id&limit=1`);
console.log(
  profiles.res.ok
    ? `OK  profiles → HTTP ${profiles.res.status} (bảng tồn tại; RLS có thể trả [] — bình thường)`
    : `LỖI profiles → HTTP ${profiles.res.status}`,
);
if (!profiles.res.ok) console.log(typeof profiles.json === "string" ? profiles.json : JSON.stringify(profiles.json, null, 2));

const rpc = await fetch(`${base}/rest/v1/rpc/app_get_user_profile`, {
  method: "POST",
  headers: { ...headers, "Content-Type": "application/json" },
  body: JSON.stringify({ p_user_id: "00000000-0000-0000-0000-000000000000" }),
});
const rpcText = await rpc.text();
console.log(
  rpc.ok || rpc.status === 400 || rpc.status === 404
    ? `OK  rpc app_get_user_profile → HTTP ${rpc.status} (hàm có trên API; 4xx có thể do UUID giả / RLS)`
    : `LỖI rpc app_get_user_profile → HTTP ${rpc.status}`,
);
if (!rpc.ok && rpc.status !== 400 && rpc.status !== 404) console.log(rpcText.slice(0, 500));

process.exit(profiles.res.ok ? 0 : 1);
