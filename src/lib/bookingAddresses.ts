import AsyncStorage from "@react-native-async-storage/async-storage";

import type { AddressItem } from "../types/bookingAddress";
import { isSupabaseConfigured, supabase } from "./supabase";

const STORAGE_PREFIX = "castnow_saved_addresses_v1";

export type PersistAddressResult = {
  address: AddressItem;
  /** `false` khi đã đăng nhập + Supabase bật nhưng insert DB thất bại (vẫn lưu máy). */
  remoteSynced: boolean;
};

function storageKey(userId?: string): string {
  return userId ? `${STORAGE_PREFIX}:${userId}` : `${STORAGE_PREFIX}:guest`;
}

function isUuidAddressId(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
}

function toFiniteCoord(v: unknown): number | undefined {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const n = parseFloat(v);
    return Number.isFinite(n) ? n : undefined;
  }
  return undefined;
}

function mapDbRow(row: Record<string, unknown>): AddressItem {
  const parts = [row.address_line, row.ward, row.district, row.city]
    .map((p) => (typeof p === "string" ? p.trim() : ""))
    .filter(Boolean);
  const noteRaw = row.note;
  const note =
    typeof noteRaw === "string" && noteRaw.trim() ? noteRaw.trim() : undefined;
  return {
    id: String(row.id),
    label: typeof row.label === "string" && row.label.trim() ? row.label.trim() : "Địa chỉ",
    detail: parts.join(", ") || String(row.address_line ?? ""),
    lat: toFiniteCoord(row.lat),
    lng: toFiniteCoord(row.lng),
    isDefault: row.is_default === true,
    contactName: typeof row.contact_name === "string" ? row.contact_name : undefined,
    phone: typeof row.contact_phone === "string" ? row.contact_phone : undefined,
    note,
  };
}

export async function listUserAddressesFromDb(userId: string): Promise<AddressItem[]> {
  if (!isSupabaseConfigured || !userId) return [];

  const { data, error } = await supabase
    .from("user_addresses")
    .select(
      "id, label, contact_name, contact_phone, address_line, ward, district, city, lat, lng, is_default, note",
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (error || !data?.length) return [];
  return data.map((row) => mapDbRow(row as Record<string, unknown>));
}

export async function loadSavedAddressesFromStorage(userId?: string): Promise<AddressItem[]> {
  try {
    const raw = await AsyncStorage.getItem(storageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is AddressItem =>
        !!item &&
        typeof item === "object" &&
        typeof (item as AddressItem).id === "string" &&
        typeof (item as AddressItem).label === "string" &&
        typeof (item as AddressItem).detail === "string",
    );
  } catch {
    return [];
  }
}

export async function saveSavedAddressesToStorage(
  userId: string | undefined,
  items: AddressItem[],
): Promise<void> {
  const persisted = items.filter((a) => !a.fromCurrentLocation);
  await AsyncStorage.setItem(storageKey(userId), JSON.stringify(persisted));
}

export async function insertUserAddressToDb(
  userId: string,
  item: Omit<AddressItem, "id" | "fromCurrentLocation">,
): Promise<AddressItem | null> {
  if (!isSupabaseConfigured) return null;

  const { data, error } = await supabase
    .from("user_addresses")
    .insert({
      user_id: userId,
      label: item.label,
      contact_name: item.contactName ?? null,
      contact_phone: item.phone ?? null,
      address_line: item.detail,
      lat: item.lat ?? null,
      lng: item.lng ?? null,
      is_default: item.isDefault === true,
      note: item.note?.trim() ? item.note.trim() : null,
    })
    .select(
      "id, label, contact_name, contact_phone, address_line, ward, district, city, lat, lng, is_default, note",
    )
    .single();

  if (error || !data) return null;
  return mapDbRow(data as Record<string, unknown>);
}

/** Địa chỉ đã lưu (DB hoặc máy) — không gồm GPS, không dùng mock. */
export async function loadPersistedBookingAddresses(userId?: string): Promise<AddressItem[]> {
  const local = await loadSavedAddressesFromStorage(userId);

  if (userId && isSupabaseConfigured) {
    const remote = await listUserAddressesFromDb(userId);
    if (remote.length > 0) {
      const localById = new Map(local.map((a) => [a.id, a]));
      const merged = remote.map((r) => {
        const prev = localById.get(r.id);
        return {
          ...r,
          note: r.note?.trim() ? r.note : prev?.note,
        };
      });
      await saveSavedAddressesToStorage(userId, merged);
      return merged;
    }
  }

  return local;
}

export async function updateUserAddressInDb(userId: string, item: AddressItem): Promise<AddressItem | null> {
  if (!isSupabaseConfigured || !isUuidAddressId(item.id)) return null;

  const { data, error } = await supabase
    .from("user_addresses")
    .update({
      label: item.label,
      contact_name: item.contactName ?? null,
      contact_phone: item.phone ?? null,
      address_line: item.detail,
      lat: item.lat ?? null,
      lng: item.lng ?? null,
      is_default: item.isDefault === true,
      note: item.note?.trim() ? item.note.trim() : null,
    })
    .eq("id", item.id)
    .eq("user_id", userId)
    .select(
      "id, label, contact_name, contact_phone, address_line, ward, district, city, lat, lng, is_default, note",
    )
    .single();

  if (error || !data) return null;
  return mapDbRow(data as Record<string, unknown>);
}

/** Xóa địa chỉ đã lưu (Supabase nếu UUID + đã đăng nhập; luôn cập nhật AsyncStorage khi có bản local). */
export async function deleteBookingAddress(userId: string | undefined, item: AddressItem): Promise<void> {
  if (userId && isSupabaseConfigured && isUuidAddressId(item.id)) {
    await supabase.from("user_addresses").delete().eq("id", item.id).eq("user_id", userId);
  }
  if (!item.fromCurrentLocation) {
    const cur = await loadSavedAddressesFromStorage(userId);
    const next = cur.filter((a) => a.id !== item.id);
    await saveSavedAddressesToStorage(userId, next);
  }
}

/**
 * Lưu chỉnh sửa địa chỉ đã có.
 * - UUID (đã đồng bộ DB): UPDATE `user_addresses` + cập nhật cache local.
 * - GPS tạm (`fromCurrentLocation`): tạo bản ghi đã lưu mới (DB/local như thêm mới), id mới.
 * - `custom-*` chỉ local: ghi đè trong AsyncStorage.
 */
export async function saveBookingAddressChanges(
  userId: string | undefined,
  prev: AddressItem,
  next: AddressItem,
): Promise<PersistAddressResult> {
  const normalized: AddressItem = {
    ...prev,
    ...next,
    id: prev.id,
    fromCurrentLocation: false,
    label: next.label.trim(),
    detail: next.detail.trim(),
    contactName: next.contactName?.trim() || undefined,
    phone: next.phone?.trim() || undefined,
    note: next.note?.trim() ? next.note.trim() : undefined,
    lat: next.lat ?? prev.lat,
    lng: next.lng ?? prev.lng,
  };

  if (userId && isSupabaseConfigured && isUuidAddressId(prev.id)) {
    const updated = await updateUserAddressInDb(userId, { ...normalized, id: prev.id });
    if (updated) {
      const cur = await loadSavedAddressesFromStorage(userId);
      const merged = cur.some((a) => a.id === prev.id)
        ? cur.map((a) => (a.id === prev.id ? updated : a))
        : [...cur, updated];
      await saveSavedAddressesToStorage(userId, merged);
      return { address: updated, remoteSynced: true };
    }
    const cur = await loadSavedAddressesFromStorage(userId);
    const merged = cur.some((a) => a.id === prev.id)
      ? cur.map((a) => (a.id === prev.id ? { ...normalized, id: prev.id } : a))
      : [...cur, { ...normalized, id: prev.id }];
    await saveSavedAddressesToStorage(userId, merged);
    return { address: { ...normalized, id: prev.id }, remoteSynced: false };
  }

  if (prev.fromCurrentLocation) {
    const draft: AddressItem = {
      ...normalized,
      id: `custom-${Date.now()}`,
      lat: normalized.lat ?? prev.lat,
      lng: normalized.lng ?? prev.lng,
    };
    return persistNewBookingAddress(userId, draft);
  }

  const cur = await loadSavedAddressesFromStorage(userId);
  if (!cur.some((a) => a.id === prev.id)) {
    return persistNewBookingAddress(userId, { ...normalized, id: `custom-${Date.now()}` });
  }
  const merged = cur.map((a) => (a.id === prev.id ? { ...normalized, id: prev.id } : a));
  await saveSavedAddressesToStorage(userId, merged);
  return { address: { ...normalized, id: prev.id }, remoteSynced: true };
}

export async function persistNewBookingAddress(
  userId: string | undefined,
  item: AddressItem,
): Promise<PersistAddressResult> {
  let saved: AddressItem = { ...item, fromCurrentLocation: false };
  let remoteSynced = true;

  if (userId && isSupabaseConfigured) {
    const inserted = await insertUserAddressToDb(userId, saved);
    if (inserted) {
      saved = inserted;
    } else {
      remoteSynced = false;
    }
  }

  const current = await loadSavedAddressesFromStorage(userId);
  const withoutDup = current.filter((a) => a.id !== saved.id);
  const next = [...withoutDup, saved];
  if (saved.isDefault) {
    for (const a of next) {
      if (a.id !== saved.id) a.isDefault = false;
    }
  }
  try {
    await saveSavedAddressesToStorage(userId, next);
  } catch (e) {
    console.warn("[bookingAddresses] saveSavedAddressesToStorage", e);
    throw new Error("LOCAL_ADDRESS_SAVE_FAILED");
  }
  return { address: saved, remoteSynced };
}
