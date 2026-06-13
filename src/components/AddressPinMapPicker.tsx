import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import * as Location from "expo-location";
import { Ionicons } from "@expo/vector-icons";

import { useLocale } from "../contexts/LocaleContext";
import { requestCastNowForegroundLocation } from "../lib/castnowLocationPermission";
import { reverseGeocodeToSingleLine } from "../lib/currentLocationAddress";
import { openLocationInExternalMaps } from "../lib/openExternalMap";
import { tryRequireRnMapboxMaps } from "../lib/rnmapboxMapsModule";
import { getMapboxAccessToken } from "../lib/mapboxAccessToken";
import { bookingTheme } from "../theme/bookingTheme";

/** TP.HCM — mặc định khi chưa có GPS. */
const DEFAULT_LAT = 10.7769;
const DEFAULT_LNG = 106.7009;

type MapUi = "no_token" | "loading" | "ready" | "error";

export type AddressPinMapPickerProps = {
  height?: number;
  onCoordinatesChange: (lat: number, lng: number) => void;
  /** Gợi ý điền ô địa chỉ chi tiết (debounce sau khi dừng kéo bản đồ). */
  onAddressLineSuggested?: (line: string) => void;
};

export type AddressPinMapPickerHandle = {
  /** Di chuyển camera tới tọa độ (và báo parent). */
  flyTo: (lat: number, lng: number, zoomLevel?: number) => void;
};

/**
 * Bản đồ kéo để chọn điểm: tâm khung = vị trí ghim.
 * Native + Mapbox token: Mapbox GL. Không token / Web: nút vị trí + mở Maps ngoài.
 */
export const AddressPinMapPicker = forwardRef<AddressPinMapPickerHandle, AddressPinMapPickerProps>(
  function AddressPinMapPicker(
    { height = 220, onCoordinatesChange, onAddressLineSuggested },
    ref,
  ) {
    const { t } = useLocale();
    const [ui, setUi] = useState<MapUi>(() => {
      if (Platform.OS === "web" || !getMapboxAccessToken()) return "no_token";
      return "loading";
    });
    const reverseSuggestTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const mapboxModRef = useRef<typeof import("@rnmapbox/maps") | null>(null);
    const mapRef = useRef<{ getCenter?: () => Promise<number[]> } | null>(null);
    const cameraRef = useRef<{ setCamera?: (config: Record<string, unknown>) => void } | null>(null);
    const [bootCenter, setBootCenter] = useState(() => ({ lat: DEFAULT_LAT, lng: DEFAULT_LNG }));
    const [fallbackPin, setFallbackPin] = useState<{ lat: number; lng: number } | null>(null);

    const runSuggest = useCallback(
      (lat: number, lng: number) => {
        if (!onAddressLineSuggested) return;
        if (reverseSuggestTimer.current) clearTimeout(reverseSuggestTimer.current);
        reverseSuggestTimer.current = setTimeout(async () => {
          reverseSuggestTimer.current = null;
          const line = await reverseGeocodeToSingleLine(lat, lng);
          if (line) onAddressLineSuggested(line);
        }, 550);
      },
      [onAddressLineSuggested],
    );

    useImperativeHandle(
      ref,
      () => ({
        flyTo: (lat: number, lng: number, zoomLevel = 16) => {
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
          setFallbackPin({ lat, lng });
          onCoordinatesChange(lat, lng);
          cameraRef.current?.setCamera?.({
            centerCoordinate: [lng, lat],
            zoomLevel,
            animationDuration: 650,
            animationMode: "flyTo",
          });
          runSuggest(lat, lng);
        },
      }),
      [onCoordinatesChange, runSuggest],
    );

    useEffect(() => {
      return () => {
        if (reverseSuggestTimer.current) clearTimeout(reverseSuggestTimer.current);
      };
    }, []);

    useEffect(() => {
      const token = getMapboxAccessToken();
      if (!token || Platform.OS === "web") return;
      let cancelled = false;
      const mod = tryRequireRnMapboxMaps();
      if (!mod) {
        setUi("no_token");
        return;
      }
      mod.default
        .setAccessToken(token)
        .then(() => {
          if (!cancelled) {
            mapboxModRef.current = mod;
            setUi("ready");
          }
        })
        .catch(() => {
          if (!cancelled) setUi("error");
        });
      return () => {
        cancelled = true;
      };
    }, []);

    useEffect(() => {
      let cancelled = false;
      (async () => {
        try {
          const last = await Location.getLastKnownPositionAsync({
            maxAge: 60 * 60 * 1000,
            requiredAccuracy: 5000,
          });
          if (cancelled || !last?.coords) return;
          const lat = last.coords.latitude;
          const lng = last.coords.longitude;
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
          setBootCenter({ lat, lng });
          onCoordinatesChange(lat, lng);
          runSuggest(lat, lng);
        } catch {
          onCoordinatesChange(DEFAULT_LAT, DEFAULT_LNG);
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [onCoordinatesChange, runSuggest]);

    const handleMapIdle = useCallback(async () => {
      if (!mapRef.current?.getCenter) return;
      try {
        const center = await mapRef.current.getCenter();
        if (!center || center.length < 2) return;
        const [lng, lat] = center;
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
        onCoordinatesChange(lat, lng);
        runSuggest(lat, lng);
      } catch {
        /* ignore */
      }
    }, [onCoordinatesChange, runSuggest]);

    const flyToMyLocation = useCallback(async () => {
      const granted = await requestCastNowForegroundLocation();
      if (!granted) return;
      try {
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
          mayShowUserSettingsDialog: true,
        });
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
        setFallbackPin({ lat, lng });
        onCoordinatesChange(lat, lng);
        cameraRef.current?.setCamera?.({
          centerCoordinate: [lng, lat],
          zoomLevel: 16,
          animationDuration: 700,
          animationMode: "flyTo",
        });
        runSuggest(lat, lng);
      } catch {
        /* ignore */
      }
    }, [onCoordinatesChange, runSuggest]);

    if (Platform.OS === "web") {
      return (
        <View style={[styles.fallbackCard, { minHeight: height }]}>
          <Text style={styles.fallbackTitle}>{t("booking.address.mapWebHint")}</Text>
          <Pressable style={styles.locBtn} onPress={flyToMyLocation}>
            <Ionicons name="locate" size={18} color={bookingTheme.colors.primary} />
            <Text style={styles.locBtnText}>{t("booking.address.mapUseMyLocation")}</Text>
          </Pressable>
        </View>
      );
    }

    if (ui === "loading") {
      return (
        <View style={[styles.loadingWrap, { height }]}>
          <ActivityIndicator color={bookingTheme.colors.primary} />
          <Text style={styles.loadingHint}>{t("booking.mapLoading")}</Text>
        </View>
      );
    }

    if (ui === "no_token" || ui === "error") {
      const pin = fallbackPin ?? bootCenter;
      const fallbackHint = !getMapboxAccessToken()
        ? t("booking.address.mapNoTokenHint")
        : ui === "error"
          ? t("booking.address.mapInitErrorHint")
          : t("booking.address.mapNativeNotLinkedHint");
      return (
        <View style={[styles.fallbackCard, { minHeight: height }]}>
          <Text style={styles.fallbackTitle}>{fallbackHint}</Text>
          {Number.isFinite(pin.lat) && Number.isFinite(pin.lng) ? (
            <Pressable
              style={styles.openMapsBtn}
              onPress={() => openLocationInExternalMaps(pin.lat, pin.lng, t("booking.mapPinLabel"))}
            >
              <Text style={styles.openMapsBtnText}>{t("booking.mapOpenExternal")}</Text>
            </Pressable>
          ) : null}
          <Pressable style={styles.locBtn} onPress={flyToMyLocation}>
            <Ionicons name="locate" size={18} color={bookingTheme.colors.primary} />
            <Text style={styles.locBtnText}>{t("booking.address.mapUseMyLocation")}</Text>
          </Pressable>
        </View>
      );
    }

    const mod = mapboxModRef.current;
    if (!mod) {
      return (
        <View style={[styles.loadingWrap, { height }]}>
          <ActivityIndicator color={bookingTheme.colors.primary} />
          <Text style={styles.loadingHint}>{t("booking.mapLoading")}</Text>
        </View>
      );
    }
    const Mapbox = mod.default;
    const { MapView, Camera } = mod;
    const bootCoord: [number, number] = [bootCenter.lng, bootCenter.lat];

    return (
      <View style={[styles.wrap, { height }]}>
        <MapView
          ref={(r: unknown) => {
            mapRef.current = r as typeof mapRef.current;
          }}
          style={StyleSheet.absoluteFillObject}
          styleURL={Mapbox.StyleURL.Street}
          scrollEnabled
          zoomEnabled
          rotateEnabled={false}
          pitchEnabled={false}
          compassEnabled={false}
          scaleBarEnabled={false}
          onMapIdle={handleMapIdle}
          regionDidChangeDebounceTime={400}
        >
          <Camera
            ref={(r: unknown) => {
              cameraRef.current = r as typeof cameraRef.current;
            }}
            centerCoordinate={bootCoord}
            zoomLevel={15}
            animationMode="none"
            animationDuration={0}
          />
        </MapView>

        <View style={styles.crosshair} pointerEvents="none">
          <View style={styles.crosshairV} />
          <View style={styles.crosshairH} />
          <View style={styles.crosshairDot} />
        </View>

        <Pressable style={styles.locFab} onPress={flyToMyLocation} accessibilityRole="button">
          <Ionicons name="locate" size={22} color="#0F766E" />
        </Pressable>

        <Text style={styles.hint} pointerEvents="none">
          {t("booking.address.mapDragHint")}
        </Text>
      </View>
    );
  },
);

const styles = StyleSheet.create({
  wrap: {
    borderRadius: bookingTheme.radius.lg,
    overflow: "hidden",
    backgroundColor: "#E5E7EB",
  },
  loadingWrap: {
    borderRadius: bookingTheme.radius.lg,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  loadingHint: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
  },
  crosshair: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  crosshairV: {
    position: "absolute",
    width: 2,
    height: 36,
    backgroundColor: "rgba(15,23,42,0.55)",
    borderRadius: 1,
  },
  crosshairH: {
    position: "absolute",
    height: 2,
    width: 36,
    backgroundColor: "rgba(15,23,42,0.55)",
    borderRadius: 1,
  },
  crosshairDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: "#FFFFFF",
    backgroundColor: bookingTheme.colors.primary,
  },
  locFab: {
    position: "absolute",
    right: 10,
    top: 10,
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.96)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(15,23,42,0.12)",
  },
  hint: {
    position: "absolute",
    bottom: 8,
    left: 12,
    right: 12,
    textAlign: "center",
    fontSize: 11,
    fontWeight: "600",
    color: "rgba(15,23,42,0.75)",
    textShadowColor: "rgba(255,255,255,0.9)",
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 4,
  },
  fallbackCard: {
    borderRadius: bookingTheme.radius.lg,
    borderWidth: 1.5,
    borderColor: bookingTheme.colors.border,
    backgroundColor: "#F8FAFC",
    padding: 16,
    justifyContent: "center",
    gap: 12,
  },
  fallbackTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: bookingTheme.colors.textSecondary,
    textAlign: "center",
  },
  locBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    borderRadius: bookingTheme.radius.md,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: bookingTheme.colors.border,
  },
  locBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: bookingTheme.colors.text,
  },
  openMapsBtn: {
    alignItems: "center",
    paddingVertical: 8,
  },
  openMapsBtnText: {
    fontSize: 14,
    fontWeight: "800",
    color: bookingTheme.colors.primary,
    textDecorationLine: "underline",
  },
});
