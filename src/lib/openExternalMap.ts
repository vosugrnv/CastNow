import { Linking, Platform } from "react-native";

/** Mở Apple Maps / Google Maps / trình duyệt theo nền tảng. */
export function openLocationInExternalMaps(latitude: number, longitude: number, label?: string): void {
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
  const q = encodeURIComponent(label?.trim() || "CastNow");
  const webFallback = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  const iosUrl = `maps://maps.apple.com/?ll=${lat},${lng}&q=${q}`;
  const androidUrl = `geo:${lat},${lng}?q=${lat},${lng}(${q})`;
  const url = Platform.OS === "ios" ? iosUrl : Platform.OS === "android" ? androidUrl : webFallback;
  Linking.openURL(url).catch(() => {
    Linking.openURL(webFallback).catch(() => {});
  });
}
