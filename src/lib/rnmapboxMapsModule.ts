import { Platform } from "react-native";

type RnMapboxModule = typeof import("@rnmapbox/maps");

let cached: RnMapboxModule | null | undefined;

/**
 * Load `@rnmapbox/maps` an toàn — trên Expo Go / build chưa link native, `require` có thể throw.
 * Dùng kết quả này thay vì `require` trực tiếp trong render.
 */
export function tryRequireRnMapboxMaps(): RnMapboxModule | null {
  if (Platform.OS === "web") return null;
  if (cached === null) return null;
  if (cached !== undefined) return cached;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cached = require("@rnmapbox/maps") as RnMapboxModule;
    return cached;
  } catch {
    cached = null;
    return null;
  }
}

/** Chỉ dùng trong test / dev nếu cần thử load lại sau khi đổi binary. */
export function clearRnMapboxMapsModuleCache(): void {
  cached = undefined;
}
