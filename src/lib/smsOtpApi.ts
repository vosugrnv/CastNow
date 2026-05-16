const DEFAULT_BASE_URL = "https://darkslategrey-weasel-236739.hostingersite.com";

function stripTrailingSlash(u: string): string {
  return u.replace(/\/+$/, "");
}

export type SmsOtpConfig = {
  baseUrl: string;
  sendPath: string;
  verifyPath: string;
  apiKey: string;
  timeoutMs: number;
};

export function readSmsOtpConfig(): SmsOtpConfig {
  const rawBase = process.env.EXPO_PUBLIC_SMS_API_BASE_URL ?? DEFAULT_BASE_URL;
  const timeoutParsed = Number(process.env.EXPO_PUBLIC_SMS_API_TIMEOUT_MS ?? "");
  const timeoutMs = Number.isFinite(timeoutParsed) && timeoutParsed > 0 ? timeoutParsed : 25_000;

  return {
    baseUrl: stripTrailingSlash(rawBase.trim() || DEFAULT_BASE_URL),
    sendPath: (process.env.EXPO_PUBLIC_SMS_SEND_PATH ?? "/api/send-otp").trim() || "/api/send-send-otp",
    verifyPath: (process.env.EXPO_PUBLIC_SMS_VERIFY_PATH ?? "/api/verify-otp").trim() || "/api/verify-otp",
    apiKey: (process.env.EXPO_PUBLIC_SMS_API_KEY ?? "").trim(),
    timeoutMs,
  };
}

/** Digits-only (VN local often starts with 0). */
export function normalizeSmsPhoneDigits(raw: string): string {
  return raw.replace(/\D/g, "");
}

/** 084... / 840... → 09... following Zalo normalization style. */
export function toVietnamLocalPhone(digitsOnly: string): string {
  const d = normalizeSmsPhoneDigits(digitsOnly);
  if (/^84\d+$/.test(d)) {
    const rest = d.slice(2);
    if (/^9\d+$/.test(rest)) return `0${rest}`;
  }
  return d.startsWith("0") ? d : d;
}

function toInternationalFromLocal(localWithZero: string): string {
  const d = normalizeSmsPhoneDigits(localWithZero);
  if (d.startsWith("0") && /^0\d{9,10}$/.test(d)) {
    return `+84${d.slice(1)}`;
  }
  if (d.startsWith("84")) {
    return `+${d}`;
  }
  return d.startsWith("+") ? d : `+${d}`;
}

function joinUrl(baseUrl: string, path: string): string {
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${baseUrl}${p}`;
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

async function postJsonJson(
  cfg: SmsOtpConfig,
  path: string,
  body: Record<string, unknown>,
): Promise<{ status: number; json: Record<string, unknown>; rawBody: string }> {
  const url = joinUrl(cfg.baseUrl, path);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), cfg.timeoutMs);

  try {
    const headers: Record<string, string> = {
      Accept: "application/json",
      "Content-Type": "application/json",
    };
    const headerKey = process.env.EXPO_PUBLIC_SMS_API_HEADER?.trim().toLowerCase();
    const authMode = process.env.EXPO_PUBLIC_SMS_AUTH_MODE?.trim().toLowerCase();
    const key = cfg.apiKey;

    if (key.length > 0) {
      if (authMode === "bearer") {
        headers.Authorization = `Bearer ${key}`;
      } else if (headerKey === "authorization" || authMode === "raw") {
        headers.Authorization = key;
      } else {
        headers[headerKey && headerKey.length > 0 ? headerKey : "x-api-key"] = key;
      }
    }

    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    const rawBody = await res.text();
    let json: Record<string, unknown> = {};
    if (rawBody.trim().length > 0) {
      try {
        json = JSON.parse(rawBody) as Record<string, unknown>;
      } catch {
        json = { parseError: true, rawBody };
      }
    }
    return { status: res.status, json, rawBody };
  } finally {
    clearTimeout(timer);
  }
}

function assertConfiguredApiKey(apiKey: string): void {
  if (!apiKey) {
    throw new Error(
      "Chưa cấu EXPO_PUBLIC_SMS_API_KEY (khóa gọi API SMS trên Hostinger). Thêm vào file .env rồi khởi động lại Expo.",
    );
  }
}

function assertValidVnLocalPhone(local: string): void {
  if (!/^0\d{9,10}$/.test(local)) {
    throw new Error("Số điện thoại Việt Nam không hợp lệ (bắt đầu bằng 0, 10–11 số).");
  }
}

function buildPhonePayload(localDigits: string): Record<string, string> {
  const useIntl = process.env.EXPO_PUBLIC_SMS_USE_INTERNATIONAL_PHONE === "1";
  if (useIntl) {
    return { phone: toInternationalFromLocal(localDigits) };
  }
  return { phone: localDigits };
}

function buildVerifyPayload(localDigits: string, code: string): Record<string, string> {
  const useIntl = process.env.EXPO_PUBLIC_SMS_USE_INTERNATIONAL_PHONE === "1";
  const phone = useIntl ? toInternationalFromLocal(localDigits) : localDigits;
  const codeKey = (process.env.EXPO_PUBLIC_SMS_VERIFY_CODE_FIELD ?? "code").trim() || "code";
  if (codeKey === "otp") {
    return { phone, otp: code };
  }
  if (codeKey === "both") {
    return { phone, code, otp: code };
  }
  return { phone, code };
}

export async function sendSmsOtp(localPhoneDigitsStartingWithZero: string): Promise<void> {
  const cfg = readSmsOtpConfig();
  assertConfiguredApiKey(cfg.apiKey);
  const local = toVietnamLocalPhone(localPhoneDigitsStartingWithZero);
  assertValidVnLocalPhone(local);

  const { status, json } = await postJsonJson(cfg, cfg.sendPath, buildPhonePayload(local));
  const ok = readBooleanFlag(json) && status >= 200 && status < 300;
  if (!ok) {
    if (status === 401) {
      throw new Error(readPrimaryMessage(json, "API key không hợp lệ hoặc thiếu quyền."));
    }
    throw new Error(readPrimaryMessage(json, `Gửi OTP thất bại (HTTP ${status}).`));
  }
}

export async function verifySmsOtp(
  localPhoneDigitsStartingWithZero: string,
  otpCode: string,
): Promise<Record<string, unknown>> {
  const cfg = readSmsOtpConfig();
  assertConfiguredApiKey(cfg.apiKey);
  const local = toVietnamLocalPhone(localPhoneDigitsStartingWithZero);
  assertValidVnLocalPhone(local);

  const code = otpCode.replace(/\s/g, "");
  if (!/^\d{4,10}$/.test(code)) {
    throw new Error("Mã OTP phải gồm 4–10 chữ số.");
  }

  const { status, json } = await postJsonJson(cfg, cfg.verifyPath, buildVerifyPayload(local, code));
  const ok = readBooleanFlag(json) && status >= 200 && status < 300;
  if (!ok) {
    throw new Error(readPrimaryMessage(json, `Xác thực OTP thất bại (HTTP ${status}).`));
  }
  return json;
}
