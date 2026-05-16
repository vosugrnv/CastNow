import { Platform } from "react-native";

let DeviceProbe: typeof import("expo-device") | null = null;

if (Platform.OS !== "web") {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- native-only, tránh bundle web cố động không cần
    DeviceProbe = require("expo-device") as typeof import("expo-device");
  } catch {
    DeviceProbe = null;
  }
}

/** Thật sự là emulator/Simulator (theo expo-device). */
export function isRuntimeEmulator(): boolean {
  if (Platform.OS === "web") return false;
  return !!(DeviceProbe && !DeviceProbe.isDevice);
}

/**
 * Có bật các tối ưu “nhẹ hơn” trên emulator (tắt realtime, bớt ảnh mạng ở Home) hay không.
 * Đặt `EXPO_PUBLIC_DISABLE_EMULATOR_PERF=1` trong `.env` rồi restart Metro để chạy gần giống máy thật (vẫn emulator — có thể treo nặng hơn).
 */
export function emulatorPerformanceModeActive(): boolean {
  if (process.env.EXPO_PUBLIC_DISABLE_EMULATOR_PERF === "1") {
    return false;
  }
  return isRuntimeEmulator();
}
