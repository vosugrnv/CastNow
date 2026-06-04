import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import type { ComponentProps } from "react";

import type { AppLocale } from "../i18n/types";

export type CastNowServiceItem = {
  id: string;
  title: string;
  /** Tiêu đề tiếng Anh (đăng ký đối tác / màn đối tác). */
  titleEn: string;
  icon: ComponentProps<typeof MaterialCommunityIcons>["name"];
};

/** Danh mục hạng mục CastNow — marketplace mẫu ảnh / casting; dùng chung cho trang chủ & đăng ký mẫu ảnh. */
export const CASTNOW_SERVICES: CastNowServiceItem[] = [
  { id: "1", title: "Chụp studio", titleEn: "Studio shoot", icon: "camera-enhance-outline" },
  { id: "2", title: "Chụp ngoài trời", titleEn: "Outdoor shoot", icon: "weather-sunny" },
  { id: "3", title: "Chụp lookbook", titleEn: "Lookbook shoot", icon: "book-open-blank-variant" },
  { id: "4", title: "Chụp thời trang", titleEn: "Fashion shoot", icon: "diamond-stone" },
  { id: "5", title: "Chụp quảng cáo", titleEn: "Commercial shoot", icon: "television-play" },
  { id: "6", title: "Chụp beauty", titleEn: "Beauty shoot", icon: "face-woman-outline" },
  { id: "7", title: "Chụp concept", titleEn: "Concept shoot", icon: "palette-outline" },
  { id: "8", title: "Chụp couple", titleEn: "Couple shoot", icon: "heart-multiple-outline" },
];

/** Tối đa số ô hiển thị trên trang chủ (lưới 4×2). */
export const CASTNOW_HOME_MAX_SLOTS = 8;

/** Mặc định khi chưa có cấu hình hoặc danh sách rỗng. */
export const CASTNOW_HOME_DEFAULT_IDS = CASTNOW_SERVICES.slice(0, CASTNOW_HOME_MAX_SLOTS).map((s) => s.id);

/** Nhóm hạng mục cho màn «Khám phá» & lọc «Dịch vụ đảm nhận» đối tác. */
export const CASTNOW_SERVICE_GROUPS: { title: string; titleEn: string; serviceIds: string[] }[] = [
  { title: "Không gian chụp", titleEn: "Shoot locations", serviceIds: ["1", "2"] },
  { title: "Look & thời trang", titleEn: "Look & fashion", serviceIds: ["3", "4"] },
  { title: "Thương mại & beauty", titleEn: "Commercial & beauty", serviceIds: ["5", "6"] },
  { title: "Concept & couple", titleEn: "Concept & couple", serviceIds: ["7", "8"] },
];

export function castnowServiceById(id: string): CastNowServiceItem | undefined {
  return CASTNOW_SERVICES.find((s) => s.id === id);
}

/** Nhóm hạng mục (đồng bộ form đăng ký đối tác — CASTNOW_MODEL_EXPERTISE_OPTIONS). */
export function castnowCategoryLabelForServiceId(serviceId: string, locale: AppLocale): string {
  const g = CASTNOW_SERVICE_GROUPS.find((row) => row.serviceIds.includes(serviceId));
  if (!g) return locale === "en" ? "Casting" : "Casting";
  return locale === "en" ? g.titleEn : g.title;
}

export function castnowServiceDisplayTitle(item: CastNowServiceItem, locale: AppLocale): string {
  return locale === "en" ? item.titleEn : item.title;
}

/** Cùng 8 hạng mục với trang chủ — dùng trong modal đăng ký hồ sơ mẫu ảnh. */
export const CASTNOW_MODEL_EXPERTISE_OPTIONS: CastNowServiceItem[] = [...CASTNOW_SERVICES];
