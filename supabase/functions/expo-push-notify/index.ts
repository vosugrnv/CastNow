/**
 * Gửi Expo Push khi có INSERT vào `app_notifications` (Supabase Database Webhook → POST URL function này).
 * App đã lưu `ExponentPushToken[...]` vào `profiles.push_token` (NotificationContext).
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-castnow-notify-secret",
};

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

type AppNotificationRow = {
  id?: string;
  target_user_id?: string | null;
  title?: string;
  body?: string;
  payload?: Record<string, unknown> | null;
};

/** Đồng bộ logic với `src/lib/expoPushToken.ts` — token sai dạng `[[...]]` khiến máy không nhận push. */
function normalizeExpoPushToken(raw: string): string {
  let t = raw.trim();
  while (t.startsWith("ExponentPushToken[[") && t.endsWith("]]")) {
    t = `ExponentPushToken[${t.slice("ExponentPushToken[[".length, -2)}]`;
  }
  return t;
}

function extractRecord(body: unknown): AppNotificationRow | null {
  if (!body || typeof body !== "object") return null;
  const o = body as Record<string, unknown>;
  if (o.record && typeof o.record === "object") return o.record as AppNotificationRow;
  return o as AppNotificationRow;
}

/** Expo trả HTTP 200 nhưng `data.status === "error"` (FCM/APNs/DeviceNotRegistered, …). */
function expoPushTicketError(expoJson: Record<string, unknown>): unknown | null {
  const d = expoJson["data"];
  if (d === undefined || d === null) return null;
  const list = Array.isArray(d) ? d : [d];
  for (const item of list) {
    if (item && typeof item === "object" && (item as Record<string, unknown>)["status"] === "error") {
      return item;
    }
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: cors });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ ok: false, error: "method_not_allowed" }), {
      status: 405,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const expected = Deno.env.get("NOTIFY_PUSH_WEBHOOK_SECRET") ?? "";
  const got = req.headers.get("x-castnow-notify-secret") ?? "";
  if (!expected || got !== expected) {
    return new Response(JSON.stringify({ ok: false, error: "unauthorized" }), {
      status: 401,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ ok: false, error: "invalid_json" }), {
      status: 400,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const record = extractRecord(body);
  const uid =
    typeof record?.target_user_id === "string" && record.target_user_id.length > 0
      ? record.target_user_id
      : null;

  if (!uid) {
    return new Response(JSON.stringify({ ok: true, skipped: "no_target_user_id" }), {
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!supabaseUrl || !serviceKey) {
    return new Response(JSON.stringify({ ok: false, error: "server_misconfigured" }), {
      status: 500,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const { data: profile, error: profileErr } = await admin
    .from("profiles")
    .select("push_token")
    .eq("id", uid)
    .maybeSingle();

  if (profileErr) {
    return new Response(JSON.stringify({ ok: false, error: "profile_lookup", detail: profileErr.message }), {
      status: 500,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const token =
    typeof profile?.push_token === "string" ? normalizeExpoPushToken(profile.push_token) : "";
  if (!token) {
    return new Response(JSON.stringify({ ok: true, skipped: "no_push_token" }), {
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const title = typeof record?.title === "string" ? record.title : "CastNow";
  const textBody = typeof record?.body === "string" ? record.body : "";
  const rawPayload =
    record?.payload && typeof record.payload === "object" && !Array.isArray(record.payload)
      ? (record.payload as Record<string, unknown>)
      : {};

  /** Expo Push API: `data` values should be strings. */
  const dataStrings: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawPayload)) {
    if (typeof v === "string") dataStrings[k] = v;
    else if (v === null || v === undefined) dataStrings[k] = "";
    else dataStrings[k] = JSON.stringify(v);
  }
  if (typeof record?.id === "string") dataStrings.notification_id = record.id;

  const displayBody = textBody.trim().length > 0 ? textBody : title || "CastNow";

  const expoBody = {
    to: token,
    sound: "default" as const,
    title,
    body: displayBody,
    channelId: "default",
    /** Android: normal priority có thể bị trì hoãn khi máy ngủ/Doze — high giúp giao tới FCM nhanh hơn. */
    priority: "high" as const,
    /** Tránh TTL = 0 làm FCM không gửi được khi máy trong Doze (theo tài liệu Expo). */
    ttl: 604800,
    data: dataStrings,
  };

  const expoRes = await fetch(EXPO_PUSH_URL, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Accept-encoding": "gzip, deflate",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(expoBody),
  });

  const expoJson = (await expoRes.json().catch(() => ({}))) as Record<string, unknown>;
  if (!expoRes.ok) {
    return new Response(
      JSON.stringify({ ok: false, error: "expo_push_http", status: expoRes.status, detail: expoJson }),
      { status: 502, headers: { ...cors, "Content-Type": "application/json" } },
    );
  }

  const ticketErr = expoPushTicketError(expoJson);
  if (ticketErr) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: "expo_push_ticket",
        detail: ticketErr,
        hint: "Xem message/details (FCM credentials trên expo.dev, token hết hạn sau cài lại app, v.v.)",
      }),
      { status: 502, headers: { ...cors, "Content-Type": "application/json" } },
    );
  }

  return new Response(JSON.stringify({ ok: true, expo: expoJson }), {
    headers: { ...cors, "Content-Type": "application/json" },
  });
});
