import type { WalletTransaction } from "./supabaseService";

/** Thu nhập đã ghi nhận vào ví (đã là phần 80% sau quyết toán đơn casting). */
function isWorkerCastingIncome(tx: WalletTransaction): boolean {
  return tx.status === "succeeded" && tx.txType === "booking_income";
}

/** Chuỗi yyyy-mm-dd theo lịch máy (local) — đồng bộ với cách user xem «hôm nay». */
function localDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseTxLocalDayKey(iso: string): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "";
  return localDateKey(new Date(t));
}

export type WorkerRevenueChartPoint = { label: string; value: number; dateKey: string };

export type WorkerHomeIncomeBundle = {
  today: number;
  yesterday: number;
  weekSum: number;
  monthSum: number;
  growthVsYesterdayPct: number;
  chart7d: WorkerRevenueChartPoint[];
};

const VI_DOW = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

/**
 * Gom từ lịch sử ví (ưu tiên các giao dịch `booking_income` = tiền về ví sau hoàn thành đơn, 80% theo backend).
 * Giới hạn: chỉ tính trên danh sách txs đã fetch (tối đa theo RPC).
 */
export function aggregateWorkerHomeIncome(txs: WalletTransaction[]): WorkerHomeIncomeBundle {
  const income = txs.filter(isWorkerCastingIncome);
  const byDay = new Map<string, number>();
  for (const tx of income) {
    const k = parseTxLocalDayKey(tx.createdAt);
    if (!k) continue;
    byDay.set(k, (byDay.get(k) ?? 0) + tx.amount);
  }

  const now = new Date();
  const todayKey = localDateKey(now);
  const yest = new Date(now);
  yest.setDate(yest.getDate() - 1);
  const yesterdayKey = localDateKey(yest);

  const today = byDay.get(todayKey) ?? 0;
  const yesterday = byDay.get(yesterdayKey) ?? 0;
  const growthVsYesterdayPct =
    yesterday <= 0 ? (today > 0 ? 100 : 0) : Math.round(((today - yesterday) / yesterday) * 100);

  const chart7d: WorkerRevenueChartPoint[] = [];
  let weekSum = 0;
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    d.setHours(0, 0, 0, 0);
    const key = localDateKey(d);
    const value = byDay.get(key) ?? 0;
    weekSum += value;
    const label = VI_DOW[d.getDay()] ?? "?";
    chart7d.push({ label, value, dateKey: key });
  }

  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  let monthSum = 0;
  for (const tx of income) {
    const t = Date.parse(tx.createdAt);
    if (Number.isNaN(t)) continue;
    const dt = new Date(t);
    if (dt >= monthStart) monthSum += tx.amount;
  }

  return { today, yesterday, weekSum, monthSum, growthVsYesterdayPct, chart7d };
}
