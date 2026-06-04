/**
 * Chuẩn hóa so khớp tên thành phố VN (địa chỉ / profile / DB) để đối tác thấy đúng tin casting.
 */

export type VnMetroKey = "hcm" | "hanoi" | "danang";

const METRO_CENTER: Record<VnMetroKey, { lat: number; lng: number }> = {
  hanoi: { lat: 21.0278, lng: 105.8342 },
  hcm: { lat: 10.7769, lng: 106.7009 },
  danang: { lat: 16.0471, lng: 108.2068 },
};

/** Ký tự thường, bỏ dấu, chỉ giữ a-z0-9 (để so khớp mềm). */
export function foldVnCityLabel(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "");
}

/** Nhận diện 3 metro lớn từ chuỗi tự do (TP.HCM, Hồ Chí Minh, Sài Gòn, …). */
export function vnMetroKeyFromCityLabel(city: string): VnMetroKey | null {
  const f = foldVnCityLabel(city);
  if (!f) return null;
  if (f.includes("danang")) return "danang";
  if (f.includes("hanoi")) return "hanoi";
  if (
    f.includes("hochiminh") ||
    f.includes("thanhphohochiminh") ||
    f.includes("tphcm") ||
    f.includes("tpchcm") ||
    f.includes("saigon") ||
    f === "hcm"
  ) {
    return "hcm";
  }
  return null;
}

/** Hai nhãn thành phố có cùng “metro” hoặc cùng chuỗi đã fold. */
export function vnCitiesEquivalent(a: string, b: string): boolean {
  const ka = vnMetroKeyFromCityLabel(a);
  const kb = vnMetroKeyFromCityLabel(b);
  if (ka && kb) return ka === kb;
  const fa = foldVnCityLabel(a);
  const fb = foldVnCityLabel(b);
  if (fa.length > 0 && fa === fb) return true;
  return false;
}

/** Tọa độ trung tâm dùng lọc bán kính (~km) khi profile không khớp key CITY_CENTER cũ. */
export function vnMetroCenterFromCityLabel(city: string): { lat: number; lng: number } | undefined {
  const k = vnMetroKeyFromCityLabel(city);
  return k ? METRO_CENTER[k] : undefined;
}
