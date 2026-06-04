import type { MarketplaceJob } from "../contexts/MarketplaceContext";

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
