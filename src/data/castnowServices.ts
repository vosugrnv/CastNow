import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import type { ComponentProps } from "react";

export type CastNowServiceItem = {
  id: string;
  title: string;
  icon: ComponentProps<typeof MaterialCommunityIcons>["name"];
};

/** Danh mục hạng mục CastNow — marketplace mẫu ảnh / casting; dùng chung cho trang chủ & đăng ký mẫu ảnh. */
export const CASTNOW_SERVICES: CastNowServiceItem[] = [
  { id: "1", title: "Chụp studio", icon: "camera-enhance-outline" },
  { id: "2", title: "Chụp ngoài trời", icon: "weather-sunny" },
  { id: "3", title: "Chụp lookbook", icon: "book-open-blank-variant" },
  { id: "4", title: "Chụp thời trang", icon: "diamond-stone" },
  { id: "5", title: "Chụp quảng cáo", icon: "television-play" },
  { id: "6", title: "Chụp beauty", icon: "face-woman-outline" },
  { id: "7", title: "Chụp concept", icon: "palette-outline" },
  { id: "8", title: "Chụp couple", icon: "heart-multiple-outline" },
];

/** Tối đa số ô hiển thị trên trang chủ (lưới 4×2). */
export const CASTNOW_HOME_MAX_SLOTS = 8;

/** Mặc định khi chưa có cấu hình hoặc danh sách rỗng. */
export const CASTNOW_HOME_DEFAULT_IDS = CASTNOW_SERVICES.slice(0, CASTNOW_HOME_MAX_SLOTS).map((s) => s.id);

/** Nhóm hạng mục cho màn «Khám phá». */
export const CASTNOW_SERVICE_GROUPS: { title: string; serviceIds: string[] }[] = [
  { title: "Không gian chụp", serviceIds: ["1", "2"] },
  { title: "Look & thời trang", serviceIds: ["3", "4"] },
  { title: "Thương mại & beauty", serviceIds: ["5", "6"] },
  { title: "Concept & couple", serviceIds: ["7", "8"] },
];

export function castnowServiceById(id: string): CastNowServiceItem | undefined {
  return CASTNOW_SERVICES.find((s) => s.id === id);
}

/** Cùng 8 hạng mục với trang chủ — dùng trong modal đăng ký hồ sơ mẫu ảnh. */
export const CASTNOW_MODEL_EXPERTISE_OPTIONS: CastNowServiceItem[] = [...CASTNOW_SERVICES];
