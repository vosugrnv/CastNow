/**
 * Ảnh Trang chủ CastNow — casting, chụp ảnh, thời trang (Unsplash).
 * Không dùng asset bundle từ app massage/KTV cũ (promo-partner, ktv*, …).
 */
function unsplash(photoId: string, width = 800): string {
  return `https://images.unsplash.com/${photoId}?q=80&w=${width}&auto=format&fit=crop`;
}

export const CASTNOW_HOME_PROMO_IMAGES = {
  /** Casting / portfolio / mẫu thời trang */
  casting: unsplash("photo-1469334031218-e382a71b716b", 900),
  /** Lookbook / editorial */
  lookbook: unsplash("photo-1524504388940-b1c1722653e1", 900),
  /** Studio / máy ảnh — slide cPoints */
  cPoints: unsplash("photo-1516035069371-29a1b244cc32", 900),
} as const;

/** Đối tác quà tặng — ẩm thực (tách khỏi nội dung casting). */
export const CASTNOW_HOME_REWARD_IMAGES = {
  foodPartner: unsplash("photo-1546069901-ba9599a7e63c", 600),
  restaurant: unsplash("photo-1555939594-58d7cb561ad1", 600),
  dining: unsplash("photo-1504674900247-0877df9cc836", 600),
} as const;
