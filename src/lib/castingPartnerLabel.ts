import type { AppLocale } from "../i18n/types";
import type { MarketplaceJob } from "../contexts/MarketplaceContext";
import { localizeJobServiceTitle } from "./localizeJobContent";

/** Nhãn vai trò đối tác theo loại tin (CastNow). */
export function partnerRoleLabelVi(providerType: MarketplaceJob["providerType"]): string {
  if (providerType === "model") return "mẫu ảnh";
  if (providerType === "photographer") return "nhiếp ảnh gia";
  return "đối tác";
}

export function partnerRoleLabelViCapitalized(providerType: MarketplaceJob["providerType"]): string {
  if (providerType === "model") return "Mẫu ảnh";
  if (providerType === "photographer") return "Nhiếp ảnh gia";
  return "Đối tác";
}

export function partnerRoleLabelEn(providerType: MarketplaceJob["providerType"]): string {
  if (providerType === "model") return "model";
  if (providerType === "photographer") return "photographer";
  return "partner";
}

/** Nhãn trong thông báo (VI đầy đủ, EN viết hoa). */
export function partnerNotificationRoleLabel(
  locale: string,
  providerType: MarketplaceJob["providerType"],
): string {
  if (locale === "en") {
    if (providerType === "model") return "Model";
    if (providerType === "photographer") return "Photographer";
    return "Partner";
  }
  return partnerRoleLabelViCapitalized(providerType);
}

/**
 * Tiêu đề sheet «tin casting mới» phía đối tác: gắn với dịch vụ thật (service title / category + vai trò đang tuyển).
 * Dựa trên `localizeJobServiceTitle` rồi đổi tiền tố Đặt/Book → Tuyển/Hiring cho đúng góc nhìn worker.
 */
export function workerIncomingJobHeadline(job: MarketplaceJob, locale: AppLocale): string {
  const title = localizeJobServiceTitle(job, locale).trim();
  if (!title) {
    if (locale === "en") {
      return `Hiring ${partnerRoleLabelEn(job.providerType)}`;
    }
    return `Tuyển ${partnerRoleLabelVi(job.providerType)}`;
  }
  if (locale === "vi") {
    return title.replace(/^Đặt\b/u, "Tuyển");
  }
  return title
    .replace(/^Book photographer\b/u, "Hiring photographer")
    .replace(/^Book model\b/u, "Hiring model")
    .replace(/^Book\b/u, "Hiring");
}
