import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { useLocale } from "../contexts/LocaleContext";
import { openLocationInExternalMaps } from "../lib/openExternalMap";
import { tryRequireRnMapboxMaps } from "../lib/rnmapboxMapsModule";
import { getMapboxAccessToken } from "../lib/mapboxAccessToken";
import type { LocationMapPreviewProps } from "./LocationMapPreview.types";

type NativeMapboxUi = "no_token" | "loading" | "ready" | "error";

function ExternalMapButton(props: {
  lat: number;
  lng: number;
  label: string;
  minHeight: number;
}) {
  const { t } = useLocale();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => openLocationInExternalMaps(props.lat, props.lng, props.label)}
      style={[styles.fallback, { minHeight: props.minHeight }]}
    >
      <Text style={styles.fallbackText}>{t("booking.mapOpenExternal")}</Text>
    </Pressable>
  );
}

/**
 * Web: mở Maps ngoài. Native: Mapbox (@rnmapbox/maps) nếu có `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN` (pk.…),
 * không thì nút mở Maps ngoài.
 */
export function LocationMapPreview({ latitude, longitude, height = 180 }: LocationMapPreviewProps) {
  const { t } = useLocale();
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const label = t("booking.mapPinLabel");

  if (Platform.OS === "web") {
    return <ExternalMapButton lat={lat} lng={lng} label={label} minHeight={height} />;
  }

  return <NativeMapboxPreview lat={lat} lng={lng} label={label} height={height} />;
}

function NativeMapboxPreview(props: { lat: number; lng: number; label: string; height: number }) {
  const { t } = useLocale();
  const { lat, lng, label, height } = props;
  const [ui, setUi] = useState<NativeMapboxUi>(() => (getMapboxAccessToken() ? "loading" : "no_token"));
  const mapboxModRef = useRef<typeof import("@rnmapbox/maps") | null>(null);

  useEffect(() => {
    const token = getMapboxAccessToken();
    if (!token) return;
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

  if (ui === "no_token" || ui === "error") {
    return <ExternalMapButton lat={lat} lng={lng} label={label} minHeight={height} />;
  }

  if (ui === "loading") {
    return (
      <View style={[styles.loadingWrap, { height }]}>
        <ActivityIndicator color="#0D9488" />
        <Text style={styles.loadingHint}>{t("booking.mapLoading")}</Text>
      </View>
    );
  }

  const mod = mapboxModRef.current;
  if (!mod) {
    return (
      <View style={[styles.loadingWrap, { height }]}>
        <ActivityIndicator color="#0D9488" />
        <Text style={styles.loadingHint}>{t("booking.mapLoading")}</Text>
      </View>
    );
  }
  const Mapbox = mod.default;
  const { MapView, Camera, PointAnnotation } = mod;
  const coordinate: [number, number] = [lng, lat];

  return (
    <View style={[styles.wrap, { height }]}>
      <MapView
        style={StyleSheet.absoluteFillObject}
        styleURL={Mapbox.StyleURL.Street}
        scrollEnabled={false}
        zoomEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
        compassEnabled={false}
        scaleBarEnabled={false}
      >
        <Camera
          centerCoordinate={coordinate}
          zoomLevel={14}
          pitch={0}
          heading={0}
          animationMode="none"
          animationDuration={0}
        />
        <PointAnnotation id="casting-pin" coordinate={coordinate} title={label}>
          <View style={styles.pinDot} />
        </PointAnnotation>
      </MapView>
      <Pressable
        accessibilityRole="button"
        onPress={() => openLocationInExternalMaps(lat, lng, label)}
        style={styles.overlayBtn}
      >
        <Text style={styles.overlayBtnText}>{t("booking.mapOpenExternal")}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#E5E7EB",
  },
  loadingWrap: {
    borderRadius: 16,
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
  overlayBtn: {
    position: "absolute",
    bottom: 10,
    left: 10,
    right: 10,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.96)",
    alignItems: "center",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(15,23,42,0.12)",
  },
  overlayBtnText: {
    fontSize: 13,
    fontWeight: "800",
    color: "#0F766E",
  },
  pinDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#0D9488",
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  fallback: {
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    backgroundColor: "#F8FAFC",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  fallbackText: {
    fontSize: 14,
    fontWeight: "800",
    color: "#0D9488",
    textDecorationLine: "underline",
  },
});
