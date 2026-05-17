import AsyncStorage from "@react-native-async-storage/async-storage";

import type { AddressItem } from "../types/bookingAddress";
import { isSupabaseConfigured, supabase } from "./supabase";

const STORAGE_PREFIX = "castnow_saved_addresses_v1";

function storageKey(userId?: string): string {
  return userId ? `${STORAGE_PREFIX}:${userId}` : `${STORAGE_PREFIX}:guest`;
}

function mapDbRow(row: Record<string, unknown>): AddressItem {
  const parts = [row.address_line, row.ward, row.district, row.city]
    .map((p) => (typeof p === "string" ? p.trim() : ""))
    .filter(Boolean);
  return {
    id: String(row.id),
    label: typeof row.label === "string" && row.label.trim() ? row.label.trim() : "Địa chỉ",
    detail: parts.join(", ") || String(row.address_line ?? ""),
    lat: typeof row.lat === "number" ? row.lat : undefined,
    lng: typeof row.lng === "number" ? row.lng : undefined,
    isDefault: row.is_default === true,
    contactName: typeof row.contact_name === "string" ? row.contact_name : undefined,
    phone: typeof row.contact_phone === "string" ? row.contact_phone : undefined,
  };
}

export async function listUserAddressesFromDb(userId: string): Promise<AddressItem[]> {
  if (!isSupabaseConfigured || !userId) return [];

  const { data, error } = await supabase
    .from("user_addresses")
    .select(
      "id, label, contact_name, contact_phone, address_line, ward, district, city, lat, lng, is_default",
    )
    .eq("user_id", userId)
    .order("is_default", { ascending: false })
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
    })
    .select(
      "id, label, contact_name, contact_phone, address_line, ward, district, city, lat, lng, is_default",
    )
    .single();

  if (error || !data) return null;
  return mapDbRow(data as Record<string, unknown>);
}

export function pickDefaultAddressId(items: AddressItem[]): string {
  if (!items.length) return "";
  const def = items.find((a) => a.isDefault);
  return def?.id ?? items[0].id;
}

/** Địa chỉ đã lưu (DB hoặc máy) — không gồm GPS, không dùng mock. */
export async function loadPersistedBookingAddresses(userId?: string): Promise<AddressItem[]> {
  if (userId && isSupabaseConfigured) {
    const remote = await listUserAddressesFromDb(userId);
    if (remote.length > 0) {
      await saveSavedAddressesToStorage(userId, remote);
      return remote;
    }
  }

  return loadSavedAddressesFromStorage(userId);
}

export async function persistNewBookingAddress(
  userId: string | undefined,
  item: AddressItem,
): Promise<AddressItem> {
  let saved: AddressItem = { ...item, fromCurrentLocation: false };

  if (userId && isSupabaseConfigured) {
    const inserted = await insertUserAddressToDb(userId, saved);
    if (inserted) saved = inserted;
  }

  const current = await loadSavedAddressesFromStorage(userId);
  const withoutDup = current.filter((a) => a.id !== saved.id);
  const next = [...withoutDup, saved];
  if (saved.isDefault) {
    for (const a of next) {
      if (a.id !== saved.id) a.isDefault = false;
    }
  } else if (next.length === 1) {
    next[0].isDefault = true;
    saved = next[0];
  }
  await saveSavedAddressesToStorage(userId, next);
  return saved;
}
