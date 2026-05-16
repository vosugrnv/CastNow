/** Đặt lại mật khẩu SĐT sau khi xác minh OTP (Hostinger / API do team cấu hình). Gọi từ app qua anon — bảo mật nhờ mã OTP. */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function stripTrailingSlash(u: string): string {
  return u.replace(/\/+$/, "");
}

function normalizeDigits(raw: string): string {
  return raw.replace(/\D/g, "");
}

function toVietnamLocalPhone(digitsOnly: string): string {
  const d = normalizeDigits(digitsOnly);
  if (/^84\d+$/.test(d)) {
    const rest = d.slice(2);
    if (/^9\d+$/.test(rest)) return `0${rest}`;
  }
  return d.startsWith("0") ? d : d;
}

function readBooleanFlag(json: Record<string, unknown>): boolean {
  const s = json.success;
  if (typeof s === "boolean") return s;
  const ok = json.ok;
  if (typeof ok === "boolean") return ok;
  const verified = json.verified;
  if (typeof verified === "boolean") return verified;
  return false;
}

function readPrimaryMessage(json: Record<string, unknown>, fallback: string): string {
  const m = json.message;
  if (typeof m === "string" && m.trim()) return m;
  const e = json.error;
  if (typeof e === "string" && e.trim()) return e;
  return fallback;
}

function toInternationalFromLocal(localWithZero: string): string {
  const d = normalizeDigits(localWithZero);
  if (d.startsWith("0") && /^0\d{9,10}$/.test(d)) {
    return `+84${d.slice(1)}`;
  }
  if (d.startsWith("84")) {
    return `+${d}`;
  }
  return d.startsWith("+") ? d : `+${d}`;
}

function buildVerifyPayload(localDigits: string, code: string): Record<string, string> {
  const useIntl = (Deno.env.get("SMS_USE_INTERNATIONAL_PHONE") ?? "").trim() === "1";
  const phone = useIntl ? toInternationalFromLocal(localDigits) : localDigits;
  const codeKey = (Deno.env.get("SMS_VERIFY_CODE_FIELD") ?? "code").trim() || "code";
  if (codeKey === "otp") {
    return { phone, otp: code };
  }
  if (codeKey === "both") {
    return { phone, code, otp: code };
  }
  return { phone, code };
}

async function verifyOtpWithProvider(localPhone: string, otpCode: string): Promise<void> {
  const DEFAULT_BASE = "https://darkslategrey-weasel-236739.hostingersite.com";
  const baseUrl = stripTrailingSlash((Deno.env.get("SMS_API_BASE_URL") ?? DEFAULT_BASE).trim() || DEFAULT_BASE);
  const verifyPath = (Deno.env.get("SMS_VERIFY_PATH") ?? "/api/verify-otp").trim() || "/api/verify-otp";
  const apiKey = (Deno.env.get("SMS_API_KEY") ?? "").trim();
  if (!apiKey) {
    throw new Error("server_misconfigured_sms_key");
  }
  const url = `${baseUrl}${verifyPath.startsWith("/") ? verifyPath : `/${verifyPath}`}`;
  const timeoutMs = Number(Deno.env.get("SMS_API_TIMEOUT_MS") ?? "25000") || 25000;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const authMode = (Deno.env.get("SMS_AUTH_MODE") ?? "").trim().toLowerCase();
  const headerKey = (Deno.env.get("SMS_API_HEADER") ?? "").trim().toLowerCase();
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
  };
  if (authMode === "bearer") {
    headers.Authorization = `Bearer ${apiKey}`;
  } else if (headerKey === "authorization" || authMode === "raw") {
    headers.Authorization = apiKey;
  } else {
    headers[headerKey && headerKey.length > 0 ? headerKey : "x-api-key"] = apiKey;
  }
  try {
    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(buildVerifyPayload(localPhone, otpCode.replace(/\s/g, ""))),
      signal: ctrl.signal,
    });
    const rawBody = await res.text();
    let json: Record<string, unknown> = {};
    if (rawBody.trim().length > 0) {
      try {
        json = JSON.parse(rawBody) as Record<string, unknown>;
      } catch {
        json = {};
      }
    }
    const ok = readBooleanFlag(json) && res.status >= 200 && res.status < 300;
    if (!ok) {
      throw new Error(readPrimaryMessage(json, `verify_failed_${res.status}`));
    }
  } finally {
    clearTimeout(timer);
  }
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

  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const phoneRaw = typeof body.phone === "string" ? body.phone : "";
    const otpRaw = typeof body.otp === "string" ? body.otp.replace(/\s/g, "") : "";
    const newPassword = typeof body.new_password === "string" ? body.new_password : "";

    const local = toVietnamLocalPhone(phoneRaw);
    if (!/^0\d{9,10}$/.test(local)) {
      return new Response(JSON.stringify({ ok: false, error: "invalid_phone" }), {
        status: 400,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }
    if (!/^\d{4,10}$/.test(otpRaw)) {
      return new Response(JSON.stringify({ ok: false, error: "invalid_otp" }), {
        status: 400,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }
    if (newPassword.length < 6) {
      return new Response(JSON.stringify({ ok: false, error: "password_too_short" }), {
        status: 400,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    await verifyOtpWithProvider(local, otpRaw);

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (!supabaseUrl || !serviceKey) {
      return new Response(JSON.stringify({ ok: false, error: "server_misconfigured" }), {
        status: 500,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
    const { error: rpcErr } = await admin.rpc("app_service_reset_phone_password", {
      p_phone: local,
      p_new_password: newPassword,
    });

    if (rpcErr) {
      const msg = (rpcErr.message ?? "").toLowerCase();
      if (msg.includes("phone_not_found")) {
        return new Response(JSON.stringify({ ok: false, error: "phone_not_found" }), {
          status: 404,
          headers: { ...cors, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ok: false, error: "reset_failed", detail: rpcErr.message }), {
        status: 400,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  } catch (e) {
    const mess = e instanceof Error ? e.message : "unknown_error";
    return new Response(JSON.stringify({ ok: false, error: mess }), {
      status: 400,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }
});
