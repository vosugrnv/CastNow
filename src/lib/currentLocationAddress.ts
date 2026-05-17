import * as Location from "expo-location";

import { requestCastNowForegroundLocation } from "./castnowLocationPermission";
import type { AddressItem } from "../types/bookingAddress";

function formatReverseGeocode(place: Location.LocationGeocodedAddress): string {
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

/** Lấy địa chỉ từ GPS khi user cho phép — trả về null nếu từ chối / lỗi. */
export async function tryCurrentLocationAddress(options?: {
  contactName?: string;
  phone?: string;
}): Promise<AddressItem | null> {
  try {
    const granted = await requestCastNowForegroundLocation();
    if (!granted) return null;

    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });

    let detail = `${position.coords.latitude.toFixed(5)}, ${position.coords.longitude.toFixed(5)}`;
    try {
      const places = await Location.reverseGeocodeAsync({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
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
      lat: position.coords.latitude,
      lng: position.coords.longitude,
      isDefault: true,
      contactName: options?.contactName?.trim() || undefined,
      phone: options?.phone?.trim() || undefined,
      fromCurrentLocation: true,
    };
  } catch {
    return null;
  }
}
