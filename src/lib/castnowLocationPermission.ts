import * as Location from "expo-location";
import { Alert, Platform } from "react-native";

/** Xin quyền vị trí khi dùng app (bản build CastNow — mô tả trong app.json / Info.plist). */
export async function requestCastNowForegroundLocation(): Promise<boolean> {
  const servicesEnabled = await Location.hasServicesEnabledAsync();
  if (!servicesEnabled) {
    Alert.alert(
      "Định vị đang tắt",
      Platform.OS === "ios"
        ? "Bật Dịch vụ định vị trong Cài đặt → Quyền riêng tư & Bảo mật → Dịch vụ định vị."
        : "Bật định vị (GPS) trên thiết bị rồi thử lại.",
    );
    return false;
  }

  const existing = await Location.getForegroundPermissionsAsync();
  if (existing.status === "granted") return true;

  if (existing.status === "denied" && !existing.canAskAgain) {
    Alert.alert(
      "CastNow chưa có quyền vị trí",
      "Vào Cài đặt → CastNow → Vị trí → «Khi dùng ứng dụng».",
    );
    return false;
  }

  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status === "granted") return true;

  if (status === "denied") {
    Alert.alert(
      "Không dùng được vị trí",
      "Bạn có thể thêm địa chỉ thủ công hoặc bật quyền vị trí cho CastNow trong Cài đặt.",
    );
  }
  return false;
}
