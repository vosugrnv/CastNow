import type { ImageSourcePropType } from "react-native";

/**
 * Ảnh Trang chủ CastNow — ba slide promo (asset 2:1, JPEG `.jpg` trong `assets/images/`).
 * Phần quà tặng bên dưới vẫn dùng Unsplash.
 */
function unsplash(photoId: string, width = 800): string {
  return `https://images.unsplash.com/${photoId}?q=80&w=${width}&auto=format&fit=crop`;
}

export const CASTNOW_HOME_PROMO_IMAGES: {
  casting: ImageSourcePropType;
  lookbook: ImageSourcePropType;
  cPoints: ImageSourcePropType;
} = {
  /** Casting / portfolio / mẫu thời trang — asset 2:1 trong `assets/images/` */
  casting: require("../../assets/images/home-promo-casting.jpg"),
  /** Lookbook / editorial */
  lookbook: require("../../assets/images/home-promo-lookbook.jpg"),
  /** Tích cPoint / đổi quà */
  cPoints: require("../../assets/images/home-promo-cpoints.jpg"),
};

/** Đối tác quà tặng — ẩm thực (tách khỏi nội dung casting). */
export const CASTNOW_HOME_REWARD_IMAGES = {
  foodPartner: unsplash("photo-1546069901-ba9599a7e63c", 600),
  restaurant: unsplash("photo-1555939594-58d7cb561ad1", 600),
  dining: unsplash("photo-1504674900247-0877df9cc836", 600),
} as const;
