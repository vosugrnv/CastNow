import AsyncStorage from "@react-native-async-storage/async-storage";
import { DeviceEventEmitter } from "react-native";

import type { MarketplaceJob } from "../contexts/MarketplaceContext";
import { vnCitiesEquivalent } from "./vnCityMatch";
import {
  jobMatchesSavedServiceArea,
  type WorkerServiceAreaPersisted,
} from "./castingServiceAreaMatch";

export type { WorkerServiceAreaPersisted };
export { jobMatchesSavedServiceArea };

export type WorkerShiftKey = "morning" | "afternoon" | "evening" | "night";

export type WorkerDayState = {
  available: boolean;
  shifts: Record<WorkerShiftKey, boolean>;
};

export const WORKER_DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export type WorkerDayKey = (typeof WORKER_DAY_KEYS)[number];

export type WeeklyScheduleState = Record<WorkerDayKey, WorkerDayState>;

const SCHEDULE_KEY = "castnow_worker_weekly_schedule_v1";
const SERVICE_AREA_KEY = "castnow_worker_service_area_v1";

export const WORKER_PARTNER_PREFS_CHANGED = "castnow_worker_partner_prefs_changed";

/** Mặc định: không ngày nào bật, không ca nào được chọn — người dùng phải bật và lưu. */
export function createEmptyWeeklySchedule(): WeeklyScheduleState {
  return Object.fromEntries(
    WORKER_DAY_KEYS.map((key) => [
      key,
      {
        available: false,
        shifts: { morning: false, afternoon: false, evening: false, night: false },
      },
    ]),
  ) as WeeklyScheduleState;
}

function parseStoredSchedule(raw: unknown): WeeklyScheduleState | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const out = createEmptyWeeklySchedule();
  for (const key of WORKER_DAY_KEYS) {
    const d = o[key];
    if (!d || typeof d !== "object") continue;
    const day = d as Record<string, unknown>;
    const shifts = day.shifts as Record<string, unknown> | undefined;
    out[key] = {
      available: Boolean(day.available),
      shifts: {
        morning: Boolean(shifts?.morning),
        afternoon: Boolean(shifts?.afternoon),
        evening: Boolean(shifts?.evening),
        night: Boolean(shifts?.night),
      },
    };
  }
  return out;
}

export async function loadWorkerWeeklySchedule(): Promise<WeeklyScheduleState | null> {
  try {
    const raw = await AsyncStorage.getItem(SCHEDULE_KEY);
    if (!raw) return null;
    return parseStoredSchedule(JSON.parse(raw));
  } catch {
    return null;
  }
}

export async function saveWorkerWeeklySchedule(state: WeeklyScheduleState): Promise<void> {
  await AsyncStorage.setItem(SCHEDULE_KEY, JSON.stringify(state));
  DeviceEventEmitter.emit(WORKER_PARTNER_PREFS_CHANGED);
}

export async function loadWorkerServiceAreaPrefs(): Promise<WorkerServiceAreaPersisted | null> {
  try {
    const raw = await AsyncStorage.getItem(SERVICE_AREA_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WorkerServiceAreaPersisted;
    if (parsed?.version !== 1 || typeof parsed.provinceCode !== "string") return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function saveWorkerServiceAreaPrefs(prefs: WorkerServiceAreaPersisted): Promise<void> {
  await AsyncStorage.setItem(SERVICE_AREA_KEY, JSON.stringify(prefs));
  DeviceEventEmitter.emit(WORKER_PARTNER_PREFS_CHANGED);
}

function hourToShift(h: number): WorkerShiftKey {
  if (h >= 22 || h < 6) return "night";
  if (h < 12) return "morning";
  if (h < 18) return "afternoon";
  return "evening";
}

/**
 * Parse chuỗi lịch casting kiểu "24/5/2026 · 14:30" (ngày đầu, giờ sau dấu ·).
 * Trả null nếu không parse được — caller nên coi là không lọc theo ca.
 */
export function parseJobScheduleToDayAndShift(
  schedule: string,
): { dayKey: WorkerDayKey; shift: WorkerShiftKey } | null {
  const s = schedule.trim();
  const segs = s.split(/\s*[·|]\s*/).map((x) => x.trim());
  const datePart = segs[0] ?? "";
  const timePart = segs[1] ?? "";
  const dm = datePart.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!dm) return null;
  const day = parseInt(dm[1], 10);
  const month = parseInt(dm[2], 10) - 1;
  const year = parseInt(dm[3], 10);
  const tm = timePart.match(/^(\d{1,2}):(\d{2})/);
  if (!tm) return null;
  const hh = parseInt(tm[1], 10);
  const mm = parseInt(tm[2], 10);
  const d = new Date(year, month, day, hh, mm);
  if (Number.isNaN(d.getTime())) return null;
  const map: WorkerDayKey[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const dayKey = map[d.getDay()];
  return { dayKey, shift: hourToShift(hh) };
}

export function workerSavedScheduleAcceptsJob(
  weekly: WeeklyScheduleState,
  jobSchedule: string,
): boolean {
  const parsed = parseJobScheduleToDayAndShift(jobSchedule);
  if (!parsed) return true;
  const day = weekly[parsed.dayKey];
  if (!day?.available) return false;
  return Boolean(day.shifts[parsed.shift]);
}

export type WorkerCastingFilterContext = {
  blockedCustomerIds: Set<string>;
  workerCity: string;
  online: boolean;
  /** null = chưa lưu lịch lần nào — không áp dụng lọc ca */
  savedWeeklySchedule: WeeklyScheduleState | null;
  /** null = chưa lưu khu vực — chỉ lọc theo thành phố làm việc trên hồ sơ */
  savedServiceArea: WorkerServiceAreaPersisted | null;
};

/**
 * Lọc tin casting `open`: nếu đã lưu lịch tuần (`savedWeeklySchedule` khác null), chỉ giữ tin có chuỗi lịch
 * parse được dạng `d/m/yyyy · HH:mm` và trùng ngày trong tuần + ca đã bật. Chưa từng lưu lịch → không lọc theo ca.
 */
export function filterOpenCastingJobsForWorker(
  jobs: MarketplaceJob[],
  ctx: WorkerCastingFilterContext,
): MarketplaceJob[] {
  if (!ctx.online) return [];

  return jobs.filter((job) => {
    if (job.status !== "open") return false;
    if (job.customerId && ctx.blockedCustomerIds.has(job.customerId)) return false;

    const regionOk = ctx.savedServiceArea
      ? jobMatchesSavedServiceArea(job, ctx.savedServiceArea)
      : vnCitiesEquivalent(job.city, ctx.workerCity);
    if (!regionOk) return false;

    if (ctx.savedWeeklySchedule) {
      if (!workerSavedScheduleAcceptsJob(ctx.savedWeeklySchedule, job.schedule)) return false;
    }
    return true;
  });
}
