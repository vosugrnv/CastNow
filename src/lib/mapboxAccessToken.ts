import Constants from "expo-constants";

/**
 * Token public Mapbox (`pk.…`) cho Geocoding API và @rnmapbox/maps.
 * - Metro có thể inline `process.env.EXPO_PUBLIC_*` lúc bundle (đôi khi rỗng nếu Metro khởi động trước khi `.env` được nạp).
 * - `app.config.js` gắn thêm vào `expo.extra` khi evaluate config → đọc runtime qua Constants.
 */
export function getMapboxAccessToken(): string {
  const fromEnv =
    typeof process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN === "string"
      ? process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN.trim()
      : "";
  if (fromEnv.length > 0) return fromEnv;

  const extra = Constants.expoConfig?.extra;
  if (extra && typeof extra === "object" && extra !== null) {
    const raw = (extra as Record<string, unknown>).EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN;
    if (typeof raw === "string" && raw.trim().length > 0) return raw.trim();
  }

  return "";
}

export function isMapboxAccessTokenConfigured(): boolean {
  return getMapboxAccessToken().length > 0;
}
