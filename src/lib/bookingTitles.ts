import type { AppLocale } from "../i18n/types";

export type BookingProviderType = "model" | "photographer";

/** Tiêu đề đơn casting hiển thị theo đối tượng đặt + hạng mục buổi chụp (không đổi tên category). */
export function marketplaceJobDisplayTitle(
  providerType: BookingProviderType,
  categoryTitle: string,
  locale: AppLocale = "vi",
): string {
  const cat = categoryTitle.trim();
  const catPhrase = cat ? cat.charAt(0).toLowerCase() + cat.slice(1) : "";
  if (locale === "en") {
    if (providerType === "photographer") {
      return catPhrase ? `Book photographer — ${catPhrase}` : "Book photographer";
    }
    return catPhrase ? `Book model — ${catPhrase}` : "Book model";
  }
  if (providerType === "photographer") {
    return catPhrase ? `Đặt nhiếp ảnh gia ${catPhrase}` : "Đặt nhiếp ảnh gia";
  }
  return catPhrase ? `Đặt mẫu ảnh ${catPhrase}` : "Đặt mẫu ảnh";
}

function block(label: string, lines: string[]): string | null {
  const body = lines.map((s) => s.trim()).filter(Boolean);
  if (body.length === 0) return null;
  return `${label}\n${body.join("\n")}`;
}

/** Gộp các ô theo đối tượng đặt + ghi chú tự do (lưu vào marketplace note). */
export function composeBookingDetailsNote(params: {
  providerType: BookingProviderType;
  modelCount?: string;
  modelGender?: string;
  modelLook?: string;
  photoStyle?: string;
  needsRetouch?: string;
  locationPref?: string;
  gearNeeds?: string;
  extraFreeText?: string;
}): string {
  const chunks: string[] = [];

  if (params.providerType === "model") {
    const b = block("[Yêu cầu mẫu ảnh]", [
      params.modelCount ? `• Số lượng mẫu: ${params.modelCount}` : "",
      params.modelGender ? `• Giới tính (nếu có): ${params.modelGender}` : "",
      params.modelLook ? `• Chiều cao / phong cách / concept: ${params.modelLook}` : "",
    ]);
    if (b) chunks.push(b);
  } else {
    const b = block("[Yêu cầu nhiếp ảnh gia]", [
      params.photoStyle ? `• Phong cách chụp: ${params.photoStyle}` : "",
      params.needsRetouch ? `• Hậu kỳ / retouch: ${params.needsRetouch}` : "",
      params.locationPref ? `• Địa điểm (studio / ngoại cảnh…): ${params.locationPref}` : "",
      params.gearNeeds ? `• Thiết bị: ${params.gearNeeds}` : "",
    ]);
    if (b) chunks.push(b);
  }

  const tail = params.extraFreeText?.trim();
  if (tail) {
    chunks.push(`[Chi tiết thêm]\n${tail}`);
  }

  return chunks.join("\n\n").trim();
}
