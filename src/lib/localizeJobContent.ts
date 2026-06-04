import type { AppLocale } from "../i18n/types";
import { marketplaceJobDisplayTitle, type BookingProviderType } from "./bookingTitles";

/** Các trường có thể có bản dịch lưu trên job (Supabase hoặc cache cục bộ). */
export type JobLocalizedFields = {
  serviceTitle: string;
  serviceTitleEn?: string;
  providerType?: BookingProviderType;
  serviceCategory?: string;
  addressLabel: string;
  addressLabelEn?: string;
  addressDetail: string;
  addressDetailEn?: string;
  note?: string;
  noteEn?: string;
};

export function localizeJobServiceTitle(job: JobLocalizedFields, locale: AppLocale): string {
  if (locale === "vi") return job.serviceTitle;
  if (job.serviceTitleEn?.trim()) return job.serviceTitleEn.trim();
  if (job.providerType && job.serviceCategory?.trim()) {
    return marketplaceJobDisplayTitle(job.providerType, job.serviceCategory, "en");
  }
  return job.serviceTitle;
}

export function localizeJobAddressLabel(job: JobLocalizedFields, locale: AppLocale): string {
  if (locale === "vi") return job.addressLabel;
  return job.addressLabelEn?.trim() || job.addressLabel;
}

export function localizeJobAddressDetail(job: JobLocalizedFields, locale: AppLocale): string {
  if (locale === "vi") return job.addressDetail;
  return job.addressDetailEn?.trim() || job.addressDetail;
}

/** Địa chỉ chi tiết khác nhãn ngắn (sau chuẩn hoá) — UI chỉ hiện một dòng chi tiết, bỏ dòng tên/ghi nhớ ngắn. */
export function jobAddressDetailDiffersFromLabel(
  job: JobLocalizedFields & { city?: string | null },
  locale: AppLocale,
): boolean {
  const addrLabel = (localizeJobAddressLabel(job, locale) || (job.city ?? "") || "").trim();
  const addrDetailRaw = (localizeJobAddressDetail(job, locale) ?? "").trim();
  if (!addrDetailRaw.length) return false;
  const norm = (s: string) => s.replace(/\s+/g, " ").toLowerCase();
  return norm(addrDetailRaw) !== norm(addrLabel);
}

export function localizeJobNote(job: JobLocalizedFields, locale: AppLocale): string | undefined {
  const raw = locale === "vi" ? job.note : job.noteEn?.trim() || job.note;
  const trimmed = raw?.trim();
  return trimmed || undefined;
}
