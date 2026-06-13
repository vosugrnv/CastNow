import { getMapboxAccessToken } from "./mapboxAccessToken";

export type MapboxAddressSuggestion = {
  id: string;
  /** Dòng hiển thị đầy đủ (place_name). */
  label: string;
  lat: number;
  lng: number;
};

type MapboxFeature = {
  id: string;
  place_name?: string;
  text?: string;
  center?: [number, number];
  geometry?: { type?: string; coordinates?: [number, number] };
};

type MapboxGeocodeResponse = {
  features?: MapboxFeature[];
};

function coordsFromFeature(f: MapboxFeature): [number, number] | null {
  if (Array.isArray(f.center) && f.center.length >= 2) {
    const [lng, lat] = f.center;
    if (Number.isFinite(lat) && Number.isFinite(lng)) return [lng, lat];
  }
  const g = f.geometry?.coordinates;
  if (Array.isArray(g) && g.length >= 2) {
    const [lng, lat] = g;
    if (Number.isFinite(lat) && Number.isFinite(lng)) return [lng, lat];
  }
  return null;
}

/**
 * Gợi ý địa chỉ (forward geocode) qua Mapbox Geocoding API.
 * Cần `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN` (pk.…).
 */
export async function searchMapboxAddressSuggestions(
  query: string,
  options?: {
    limit?: number;
    /** [lng, lat] — ưu tiên kết quả gần điểm này (vd. ghim bản đồ). */
    proximity?: [number, number];
    signal?: AbortSignal;
  },
): Promise<MapboxAddressSuggestion[]> {
  const q = query.trim();
  const token = getMapboxAccessToken();
  if (!token || q.length < 2) return [];

  const limit = Math.min(Math.max(options?.limit ?? 6, 1), 10);
  const proximity = options?.proximity;

  const base = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(q)}.json`;
  const u = new URL(base);
  u.searchParams.set("access_token", token);
  u.searchParams.set("limit", String(limit));
  u.searchParams.set("language", "vi");
  u.searchParams.set("country", "vn");
  u.searchParams.set("types", "address,poi,place,locality,neighborhood,region");
  if (
    proximity &&
    proximity.length >= 2 &&
    Number.isFinite(proximity[0]) &&
    Number.isFinite(proximity[1])
  ) {
    u.searchParams.set("proximity", `${proximity[0]},${proximity[1]}`);
  }

  const res = await fetch(u.toString(), { signal: options?.signal });
  if (!res.ok) return [];

  const json = (await res.json()) as MapboxGeocodeResponse;
  const features = json.features ?? [];
  const out: MapboxAddressSuggestion[] = [];

  for (const f of features) {
    const cc = coordsFromFeature(f);
    if (!cc) continue;
    const [lng, lat] = cc;
    const label = (typeof f.place_name === "string" && f.place_name.trim()
      ? f.place_name
      : typeof f.text === "string"
        ? f.text
        : q
    ).trim();
    if (!label) continue;
    out.push({
      id: typeof f.id === "string" && f.id ? f.id : `${lat},${lng},${out.length}`,
      label,
      lat,
      lng,
    });
  }

  return out;
}

export function isMapboxGeocodingConfigured(): boolean {
  return getMapboxAccessToken().length > 0;
}
