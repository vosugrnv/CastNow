import { formatErrorMessage } from "./formatErrorMessage";
import { isSupabaseConfigured } from "./supabase";

async function readJsonResponse(res: Response): Promise<Record<string, unknown>> {
  const raw = await res.text();
  if (!raw.trim()) return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return { raw };
  }
}

/** Đặt lại mật khẩu trong bảng app_users — Edge Function xác minh OTP phía server. */
export async function resetPhonePasswordViaEdge(params: {
  phoneDigitsStartingWithZero: string;
  otp: string;
  newPassword: string;
}): Promise<void> {
  const base = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
  const anon = (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();

  if (!isSupabaseConfigured || !base || !anon) {
    throw new Error("Chưa cấu hình Supabase (URL / anon key) — không thể đặt lại mật khẩu online.");
  }

  const res = await fetch(`${base}/functions/v1/phone-password-reset`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${anon}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      phone: params.phoneDigitsStartingWithZero,
      otp: params.otp.replace(/\s/g, ""),
      new_password: params.newPassword,
    }),
  });

  const json = await readJsonResponse(res);
  const ok = json.ok === true;
  if (!ok) {
    const code = typeof json.error === "string" ? json.error.toLowerCase() : "";
    if (code === "invalid_phone" || code.includes("verify_failed")) {
      throw new Error("Số điện thoại hoặc mã OTP không hợp lệ.");
    }
    if (code === "phone_not_found") {
      throw new Error("Số này chưa đăng ký tài khoản CastNow (hoặc dùng đăng nhập khác).");
    }
    if (code === "password_too_short") {
      throw new Error("Mật khẩu mới phải có ít nhất 6 ký tự.");
    }
    const detail = json.detail != null ? String(json.detail) : formatErrorMessage(json.error ?? json);
    throw new Error(detail || `Đặt lại mật khẩu thất bại (HTTP ${res.status}).`);
  }
}
