import { VN_PROVINCE_WARDS } from "../data/vnProvinceWards";
import { foldVnCityLabel, vnCitiesEquivalent } from "./vnCityMatch";

export type WorkerServiceAreaPersisted = {
  version: 1;
  provinceCode: string;
  provinceName: string;
  wardsByProvince: Record<string, string[]>;
  radiusKm?: number;
  acceptOutsideCity?: boolean;
  autoExpand?: boolean;
};

/** Các trường địa chỉ tin casting dùng để khớp phường/xã */
export type CastingJobAddressSlice = {
  city: string;
  addressDetail?: string;
  addressDetailEn?: string;
  addressLabel?: string;
  addressLabelEn?: string;
  lat?: number;
  lng?: number;
};

function provinceNameForCode(code: string): string | undefined {
  return VN_PROVINCE_WARDS.find((p) => p.code === code)?.name;
}

function jobHaystackForWardMatch(job: CastingJobAddressSlice): string {
  return [job.addressDetail, job.addressDetailEn, job.addressLabel, job.addressLabelEn, job.city]
    .filter(Boolean)
    .join(" ");
}

/** Bỏ tiền tố hành chính thường gặp để khớp địa chỉ tự do ("Bến Thành" vs "Phường Bến Thành"). */
function stripVnWardAdministrativePrefix(raw: string): string {
  return raw
    .trim()
    .replace(/^(Đặc khu|Dac khu)\s+/iu, "")
    .replace(/^(Phường|Ph\.|P\.)\s+/iu, "")
    .replace(/^(Xã|X\.)\s+/iu, "")
    .replace(/^(Thị trấn|TT\.)\s+/iu, "")
    .trim();
}

/** Chuỗi fold dùng để tìm trong địa chỉ — tránh khóa quá ngắn gây nhậm khớp. */
function wardFoldedMatchKeys(wardName: string): string[] {
  const raw = wardName.trim();
  const keys = new Set<string>();
  const full = foldVnCityLabel(raw);
  if (full.length >= 4) keys.add(full);
  const stripped = stripVnWardAdministrativePrefix(raw);
  if (stripped && stripped !== raw.trim()) {
    const core = foldVnCityLabel(stripped);
    if (core.length >= 4 && core !== full) keys.add(core);
  }
  return [...keys];
}

function wardNameMatchesAddress(wardName: string, haystack: string): boolean {
  const hay = foldVnCityLabel(haystack);
  if (hay.length < 2) return false;

  for (const k of wardFoldedMatchKeys(wardName)) {
    if (hay.includes(k)) return true;
  }

  /** Khớp theo từng đoạn sau dấu phẩy / dấu chấm giữa (địa chỉ ghép nhiều cấp). */
  for (const segment of haystack.split(/[,·|]/)) {
    const seg = foldVnCityLabel(segment);
    if (seg.length < 4) continue;
    for (const k of wardFoldedMatchKeys(wardName)) {
      if (seg.includes(k) || (k.length >= 6 && k.includes(seg))) return true;
    }
  }

  return false;
}

export function hasWardSelectionsInPrefs(saved: WorkerServiceAreaPersisted): boolean {
  return Object.values(saved.wardsByProvince ?? {}).some((arr) => Array.isArray(arr) && arr.length > 0);
}

/**
 * Tin casting phải cùng tỉnh/TP (theo `job.city`) và địa chỉ có chứa ít nhất một phường/xã đã chọn
 * (khớp mềm: tên sau tiền tố Phường/Xã/P., và theo từng đoạn địa chỉ).
 * Nếu `saved.autoExpand === true`: cùng tỉnh/TP với một nhóm phường đã chọn nhưng địa chỉ không ghi rõ phường vẫn hiển thị.
 */
export function jobMatchesSavedServiceArea(job: CastingJobAddressSlice, saved: WorkerServiceAreaPersisted): boolean {
  const hay = jobHaystackForWardMatch(job);
  let sameMetroAsSelectedWards = false;

  for (const [code, wards] of Object.entries(saved.wardsByProvince ?? {})) {
    const provName = provinceNameForCode(code);
    if (!provName || !wards?.length) continue;
    if (!vnCitiesEquivalent(job.city, provName)) continue;
    sameMetroAsSelectedWards = true;
    if (wards.some((w) => wardNameMatchesAddress(w, hay))) return true;
  }

  if (saved.autoExpand && sameMetroAsSelectedWards) return true;
  return false;
}

/** Danh sách nhãn tỉnh/TP để ghi `worker_profiles.service_areas` (notify fallback + tương thích cũ). */
export function serviceAreaLabelsFromPrefs(prefs: WorkerServiceAreaPersisted): string[] {
  const names = new Set<string>();
  const primary = prefs.provinceName?.trim();
  if (primary) names.add(primary);
  for (const code of Object.keys(prefs.wardsByProvince ?? {})) {
    const n = provinceNameForCode(code)?.trim();
    if (n) names.add(n);
  }
  return [...names];
}

export function parsePartnerCastingAreaJson(raw: unknown): WorkerServiceAreaPersisted | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (o.version !== 1 || typeof o.provinceCode !== "string" || typeof o.provinceName !== "string") return null;
  const wbp = o.wardsByProvince;
  if (!wbp || typeof wbp !== "object") return null;
  return {
    version: 1,
    provinceCode: o.provinceCode,
    provinceName: o.provinceName,
    wardsByProvince: wbp as Record<string, string[]>,
    radiusKm: typeof o.radiusKm === "number" ? o.radiusKm : undefined,
    acceptOutsideCity: typeof o.acceptOutsideCity === "boolean" ? o.acceptOutsideCity : undefined,
    autoExpand: typeof o.autoExpand === "boolean" ? o.autoExpand : undefined,
  };
}
