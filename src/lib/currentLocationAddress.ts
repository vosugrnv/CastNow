import * as Location from "expo-location";

import { requestCastNowForegroundLocation } from "./castnowLocationPermission";
import type { AddressItem } from "../types/bookingAddress";

const CURRENT_FIX_TIMEOUT_MS = 22_000;

export function formatReverseGeocode(place: Location.LocationGeocodedAddress): string {
  const parts = [
    place.name,
    place.street,
    place.streetNumber,
    place.subregion,
    place.district,
    place.city,
    place.region,
  ]
    .map((p) => (p ? String(p).trim() : ""))
    .filter(Boolean);
  const unique = [...new Set(parts)];
  return unique.join(", ");
}

/** Một dòng địa chỉ từ tọa độ (cho gợi ý khi kéo bản đồ). */
export async function reverseGeocodeToSingleLine(
  latitude: number,
  longitude: number,
): Promise<string | null> {
  try {
    const places = await Location.reverseGeocodeAsync({ latitude, longitude });
    if (!places[0]) return null;
    const formatted = formatReverseGeocode(places[0]);
    return formatted.length >= 6 ? formatted : null;
  } catch {
    return null;
  }
}

async function resolveCoords(): Promise<{ latitude: number; longitude: number } | null> {
  const currentPromise = Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.High,
    mayShowUserSettingsDialog: true,
  });

  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error("location_timeout")), CURRENT_FIX_TIMEOUT_MS);
  });

  try {
    const position = await Promise.race([currentPromise, timeoutPromise]);
    if (timeoutId) clearTimeout(timeoutId);
    return { latitude: position.coords.latitude, longitude: position.coords.longitude };
  } catch {
    if (timeoutId) clearTimeout(timeoutId);
    /** Chỉ dùng last-known khi còn tươi đối mới — tránh ghim nhầm vài km / vài giờ trước. */
    const lastKnown = await Location.getLastKnownPositionAsync({
      maxAge: 90_000,
      requiredAccuracy: 800,
    });
    if (lastKnown?.coords) {
      return { latitude: lastKnown.coords.latitude, longitude: lastKnown.coords.longitude };
    }
    return null;
  }
}

/** Lấy địa chỉ từ GPS khi user cho phép — trả về null nếu từ chối / lỗi. */
export async function tryCurrentLocationAddress(options?: {
  contactName?: string;
  phone?: string;
}): Promise<AddressItem | null> {
  try {
    const granted = await requestCastNowForegroundLocation();
    if (!granted) return null;

    const coords = await resolveCoords();
    if (!coords) return null;

    let detail = `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`;
    try {
      const places = await Location.reverseGeocodeAsync({
        latitude: coords.latitude,
        longitude: coords.longitude,
      });
      if (places[0]) {
        const formatted = formatReverseGeocode(places[0]);
        if (formatted.length >= 6) detail = formatted;
      }
    } catch {
      // Giữ tọa độ nếu reverse geocode thất bại
    }

    return {
      id: `geo-${Date.now()}`,
      label: "Vị trí hiện tại",
      detail,
      lat: coords.latitude,
      lng: coords.longitude,
      isDefault: false,
      contactName: options?.contactName?.trim() || undefined,
      phone: options?.phone?.trim() || undefined,
      fromCurrentLocation: true,
    };
  } catch {
    return null;
  }
}
