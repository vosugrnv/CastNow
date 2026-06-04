import type { WalletTransaction } from "./supabaseService";
import type { AppLocale } from "../i18n/types";

/** Chuẩn hoá dấu / loại hiển thị cho ví CastNow (đối tác & sao kê). */
export type WorkerWalletRowKind = "earning" | "topup" | "withdraw" | "adjustment" | "other";

export function workerWalletRowKind(tx: WalletTransaction): WorkerWalletRowKind {
  const type = (tx.txType || "").toLowerCase();
  if (type === "booking_income") return "earning";
  if (type === "topup") return "topup";
  if (type === "withdrawal") return "withdraw";
  if (type === "adjustment") return "adjustment";
  return "other";
}

export function workerWalletAmountSign(tx: WalletTransaction): { sign: "+" | "-"; abs: number } {
  const type = (tx.txType || "").toLowerCase();
  const abs = Math.abs(tx.amount);
  if (type === "withdrawal" || type === "booking_payment") {
    return { sign: "-", abs };
  }
  return { sign: "+", abs };
}

export function formatWalletTxTime(iso: string, locale: AppLocale): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const now = new Date();
    const sameDay =
      d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
    const timeFmt = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
    });
    if (sameDay) {
      return timeFmt.format(d);
    }
    const dateFmt = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "vi-VN", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
    return dateFmt.format(d);
  } catch {
    return "";
  }
}

export function walletTxListItemTitle(tx: WalletTransaction, fallback: string): string {
  const n = (tx.note || "").trim();
  return n || fallback;
}

export function formatWalletTxDayHeading(
  iso: string,
  locale: AppLocale,
  labels: { today: string; yesterday: string },
): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const today = new Date();
    const yest = new Date(today);
    yest.setDate(yest.getDate() - 1);
    const same = (a: Date, b: Date) =>
      a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
    if (same(d, today)) return labels.today;
    if (same(d, yest)) return labels.yesterday;
    return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(d);
  } catch {
    return "";
  }
}
