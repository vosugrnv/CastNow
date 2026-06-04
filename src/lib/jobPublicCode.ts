import { isValidMinAmountVnd } from "../constants/minAmountVnd";

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Mã đơn 10 ký tự (offline / optimistic) — server sinh mã chuẩn khi có Supabase. */
export function generateLocalJobPublicCode(): string {
  let code = "";
  for (let i = 0; i < 10; i += 1) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

export function parseBudgetVndInput(raw: string): number | null {
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) return null;
  const value = Number(digits);
  if (!isValidMinAmountVnd(value)) return null;
  return Math.round(value);
}

export function formatBudgetVndInput(value: number): string {
  return new Intl.NumberFormat("vi-VN").format(Math.round(value));
}

/** Chuỗi lịch do app tạo: `DD/MM/YYYY · HH:mm` (AddressSelect → draft.schedule). */
export function parseBookingScheduleToParts(schedule: string): {
  day: string;
  month: string;
  year: string;
  hour: string;
  minute: string;
} | null {
  const trimmed = schedule.trim();
  const m = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})\s*·\s*(\d{2}):(\d{2})/);
  if (!m) return null;
  return { day: m[1], month: m[2], year: m[3], hour: m[4], minute: m[5] };
}
