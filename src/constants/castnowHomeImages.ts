import type { ImageSourcePropType } from "react-native";

/**
 * Ảnh Trang chủ CastNow — ba slide promo (JPEG trong `assets/images/`).
 * Thẻ «cPoints & quà»: ảnh JPEG (file .png giả mạo chứa JPEG khiến AAPT build Android lỗi).
 */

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

/** Thẻ «cPoints & quà» trên Home — ảnh minh hoạ voucher (nạp thẻ, Highlands, nhà hàng). */
export const CASTNOW_HOME_REWARD_IMAGES = {
  topup: require("../../assets/images/home-reward-topup.jpg") as ImageSourcePropType,
  highlands: require("../../assets/images/home-reward-highlands.jpg") as ImageSourcePropType,
  restaurant: require("../../assets/images/home-reward-restaurant.jpg") as ImageSourcePropType,
} as const;
