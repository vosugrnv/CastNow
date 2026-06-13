import * as Updates from "expo-updates";
import { useEffect } from "react";
import { Platform } from "react-native";

/**
 * EAS Update (OTA): khi mở app bản release/dev-client, kiểm tra bản JS mới và reload nếu có.
 * Metro (__DEV__) và web bỏ qua.
 */
export function ExpoOtaOnColdStart() {
  useEffect(() => {
    if (__DEV__ || Platform.OS === "web") return;
    let cancelled = false;
    void (async () => {
      try {
        if (!Updates.isEnabled) return;
        const check = await Updates.checkForUpdateAsync();
        if (cancelled || !check.isAvailable) return;
        await Updates.fetchUpdateAsync();
        await Updates.reloadAsync();
      } catch {
        /* mạng lỗi / chưa cấu hình channel — không chặn khởi động */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return null;
}
