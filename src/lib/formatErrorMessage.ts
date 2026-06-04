/**
 * Chuyển mọi giá trị lỗi (Supabase, fetch, object lồng nhau) thành chuỗi hiển thị được.
 * Tránh Alert hiện "[object Object]".
 */
export function formatErrorMessage(err: unknown): string {
  if (err == null) return "Đã xảy ra lỗi không xác định.";
  if (typeof err === "string") return err.trim() || "Đã xảy ra lỗi không xác định.";
  if (typeof err === "number" || typeof err === "boolean") return String(err);

  if (err instanceof Error) {
    const m = (err as Error).message;
    if (typeof m === "string" && /network request failed/i.test(m)) {
      return "Không kết nối được máy chủ. Kiểm tra Wi‑Fi/4G và cấu hình Supabase (EXPO_PUBLIC_SUPABASE_URL trong .env), rồi thử lại.";
    }
    if (typeof m === "string" && m.trim()) return m.trim();
    if (m != null && typeof m === "object") return formatErrorMessage(m);
    return (err as Error).name || "Lỗi không xác định";
  }

  if (typeof err === "object") {
    const o = err as Record<string, unknown>;

    if (typeof o.message === "string" && o.message.trim()) return o.message.trim();
    if (typeof o.error === "string" && o.error.trim()) return o.error.trim();
    if (typeof o.msg === "string" && o.msg.trim()) return o.msg.trim();
    if (typeof o.description === "string" && o.description.trim()) return o.description.trim();
    if (typeof o.details === "string" && o.details.trim()) return o.details.trim();
    if (typeof o.hint === "string" && o.hint.trim()) return o.hint.trim();

    if (o.message != null && typeof o.message === "object") return formatErrorMessage(o.message);

    const code = o.code != null ? String(o.code) : "";
    if (code && code !== "[object Object]") {
      const base = typeof o.message === "string" ? o.message : "";
      return [code, base].filter(Boolean).join(": ") || code;
    }

    try {
      const s = JSON.stringify(err);
      if (s && s !== "{}") return s.length > 500 ? `${s.slice(0, 500)}…` : s;
    } catch {
      /* ignore */
    }
  }

  return "Đã xảy ra lỗi. Vui lòng thử lại.";
}
