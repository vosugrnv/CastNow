import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Alert } from "react-native";

import {
  CASTNOW_SERVICES,
  type CastNowServiceItem,
  CASTNOW_HOME_DEFAULT_IDS,
  CASTNOW_HOME_MAX_SLOTS,
} from "../data/castnowServices";

const STORAGE_KEY = "castnow_home_favorite_service_ids_v1";

function sanitizeIds(ids: string[]): string[] {
  const valid = new Set(CASTNOW_SERVICES.map((s) => s.id));
  return ids.filter((id) => valid.has(id)).slice(0, CASTNOW_HOME_MAX_SLOTS);
}

function resolveOrderedItems(ids: string[]): CastNowServiceItem[] {
  const map = new Map(CASTNOW_SERVICES.map((s) => [s.id, s]));
  return ids.map((id) => map.get(id)).filter(Boolean) as CastNowServiceItem[];
}

type FavoriteServicesContextValue = {
  hydrated: boolean;
  favoriteIds: string[];
  /** Luôn có ít nhất một danh sách để hiển thị trên trang chủ (fallback mặc định). */
  homeServices: CastNowServiceItem[];
  addFavorite: (id: string) => void;
  removeFavorite: (id: string) => void;
  moveFavorite: (index: number, delta: -1 | 1) => void;
};

const FavoriteServicesContext = createContext<FavoriteServicesContextValue | null>(null);

export function FavoriteServicesProvider({ children }: { children: React.ReactNode }) {
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => [...CASTNOW_HOME_DEFAULT_IDS]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (cancelled || !raw) return;
        try {
          const parsed = JSON.parse(raw) as unknown;
          if (Array.isArray(parsed) && parsed.every((x) => typeof x === "string")) {
            setFavoriteIds(sanitizeIds(parsed as string[]));
          }
        } catch {
          /* ignore */
        }
      })
      .finally(() => {
        if (!cancelled) setHydrated(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const persist = useCallback((next: string[]) => {
    const cleaned = sanitizeIds(next);
    setFavoriteIds(cleaned);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned)).catch(() => {});
  }, []);

  const addFavorite = useCallback(
    (id: string) => {
      if (!CASTNOW_SERVICES.some((s) => s.id === id)) return;
      if (favoriteIds.includes(id)) return;
      if (favoriteIds.length >= CASTNOW_HOME_MAX_SLOTS) {
        Alert.alert(
          "CastNow",
          `Trang chủ chỉ hiển thị tối đa ${CASTNOW_HOME_MAX_SLOTS} hạng mục. Gỡ một mục trong «Yêu thích» để thêm mới.`,
        );
        return;
      }
      persist([...favoriteIds, id]);
    },
    [favoriteIds, persist],
  );

  const removeFavorite = useCallback(
    (id: string) => {
      persist(favoriteIds.filter((x) => x !== id));
    },
    [favoriteIds, persist],
  );

  const moveFavorite = useCallback(
    (index: number, delta: -1 | 1) => {
      const next = [...favoriteIds];
      const j = index + delta;
      if (j < 0 || j >= next.length) return;
      const t = next[index];
      next[index] = next[j];
      next[j] = t;
      persist(next);
    },
    [favoriteIds, persist],
  );

  const homeServices = useMemo(() => {
    const cleaned = sanitizeIds(favoriteIds);
    const ids = cleaned.length > 0 ? cleaned : [...CASTNOW_HOME_DEFAULT_IDS];
    return resolveOrderedItems(ids).slice(0, CASTNOW_HOME_MAX_SLOTS);
  }, [favoriteIds]);

  const value = useMemo<FavoriteServicesContextValue>(
    () => ({
      hydrated,
      favoriteIds,
      homeServices,
      addFavorite,
      removeFavorite,
      moveFavorite,
    }),
    [hydrated, favoriteIds, homeServices, addFavorite, removeFavorite, moveFavorite],
  );

  return (
    <FavoriteServicesContext.Provider value={value}>{children}</FavoriteServicesContext.Provider>
  );
}

export function useFavoriteServices(): FavoriteServicesContextValue {
  const ctx = useContext(FavoriteServicesContext);
  if (!ctx) {
    throw new Error("useFavoriteServices must be used within FavoriteServicesProvider");
  }
  return ctx;
}
