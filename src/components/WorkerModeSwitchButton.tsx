import React from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

import { useAppMode } from "../contexts/AppModeContext";
import { useLocale } from "../contexts/LocaleContext";

type Variant = "compact" | "banner" | "pill";

type Props = {
  variant?: Variant;
  onRegisterPartner?: () => void;
};

/**
 * Chuyển giữa chế độ khách và chế độ đối tác (mẫu ảnh / NAG — casting & lịch chụp).
 *
 * - compact: nút tròn nhỏ (dùng trên header home)
 * - pill: nút chữ nhật bo tròn (dùng trong header màn mẫu ảnh)
 * - banner: card to có tiêu đề + mô tả (dùng trong AccountScreen)
 */
export default function WorkerModeSwitchButton({
  variant = "pill",
  onRegisterPartner,
}: Props) {
  const { mode, isWorkerEnabled, setMode, requestWorkerMode } = useAppMode();
  const { t } = useLocale();

  const goToWorker = () => {
    void requestWorkerMode({ onRegisterPartner });
  };

  const goToCustomer = () => {
    void setMode("customer");
  };

  if (variant === "compact") {
    const isWorker = mode === "worker";
    return (
      <Pressable
        onPress={isWorker ? goToCustomer : goToWorker}
        style={[styles.compact, isWorker ? styles.compactWorker : styles.compactCustomer]}
        accessibilityRole="button"
        accessibilityLabel={isWorker ? t("partner.mode.a11yToCustomer") : t("partner.mode.a11yToPartner")}
        hitSlop={8}
      >
        <MaterialCommunityIcons
          name={isWorker ? "account-switch-outline" : "camera-account"}
          size={18}
          color="#FFFFFF"
        />
      </Pressable>
    );
  }

  if (variant === "pill") {
    const isWorker = mode === "worker";
    return (
      <Pressable
        onPress={isWorker ? goToCustomer : goToWorker}
        style={styles.pillOuter}
        accessibilityRole="button"
      >
        <LinearGradient
          colors={
            isWorker
              ? ["rgba(255,255,255,0.22)", "rgba(255,255,255,0.12)"]
              : ["#0D9488", "#14B8A6"]
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.pillInner}
        >
          <MaterialCommunityIcons
            name={isWorker ? "account-switch" : "camera-account"}
            size={16}
            color="#FFFFFF"
          />
          <Text style={styles.pillText}>
            {isWorker ? t("partner.mode.toCustomer") : t("partner.mode.openPartner")}
          </Text>
        </LinearGradient>
      </Pressable>
    );
  }

  const handleBannerPress = () => {
    if (isWorkerEnabled) {
      void requestWorkerMode({ onRegisterPartner });
    } else if (onRegisterPartner) {
      onRegisterPartner();
    } else {
      void requestWorkerMode({ onRegisterPartner });
    }
  };

  // banner
  return (
    <Pressable onPress={handleBannerPress} style={styles.bannerOuter} accessibilityRole="button">
      <LinearGradient
        colors={["#0D9488", "#14B8A6", "#2DD4BF"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.bannerInner}
      >
        <View style={styles.bannerIconWrap}>
          <MaterialCommunityIcons
            name="camera-account"
            size={26}
            color="#FFFFFF"
          />
        </View>
        <View style={styles.bannerTextCol}>
          <Text style={styles.bannerTitle}>
            {isWorkerEnabled ? t("partner.mode.switchToPartner") : t("partner.mode.registerBanner")}
          </Text>
          <Text style={styles.bannerSub} numberOfLines={2}>
            {isWorkerEnabled ? t("partner.mode.switchSubEnabled") : t("partner.mode.switchSubDisabled")}
          </Text>
        </View>
        <View style={styles.bannerChevron}>
          <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
        </View>
      </LinearGradient>
    </Pressable>
  );
}

const shadow = Platform.select({
  ios: {
    shadowColor: "#0D9488",
    shadowOpacity: 0.22,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
  },
  android: { elevation: 4 },
});

const styles = StyleSheet.create({
  // Compact: icon tròn trên header
  compact: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.35)",
    ...(shadow ?? {}),
  },
  compactCustomer: {
    backgroundColor: "#0D9488",
  },
  compactWorker: {
    backgroundColor: "rgba(255,255,255,0.22)",
  },

  // Pill: nút bầu dục nhỏ
  pillOuter: {
    borderRadius: 999,
    overflow: "hidden",
    ...(shadow ?? {}),
  },
  pillInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  pillText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 12,
    letterSpacing: 0.2,
  },

  // Banner
  bannerOuter: {
    borderRadius: 18,
    overflow: "hidden",
    ...(shadow ?? {}),
  },
  bannerInner: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    gap: 14,
  },
  bannerIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.35)",
  },
  bannerTextCol: {
    flex: 1,
    gap: 4,
  },
  bannerTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  bannerSub: {
    color: "rgba(255,255,255,0.92)",
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "500",
  },
  bannerChevron: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
});
