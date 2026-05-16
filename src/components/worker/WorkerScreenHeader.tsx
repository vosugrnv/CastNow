import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { workerColors as C } from "../../theme/workerTheme";

type Props = {
  title: string;
  subtitle?: string;
  rightIcon?: React.ComponentProps<typeof Ionicons>["name"];
  onRightPress?: () => void;
  rightLabel?: string;
};

/**
 * Header chuẩn cho các màn con trong CastNow Partner.
 * Có gradient teal, nút back, tiêu đề và (tuỳ chọn) action phải.
 */
export default function WorkerScreenHeader({
  title,
  subtitle,
  rightIcon,
  onRightPress,
  rightLabel,
}: Props) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();

  const canGoBack = navigation.canGoBack();

  return (
    <LinearGradient
      colors={[C.primaryDeep, C.primary, "#14B8A6"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.hero, { paddingTop: insets.top + 14 }]}
    >
      <View style={styles.heroBlob1} />
      <View style={styles.heroBlob2} />

      <View style={styles.row}>
        {canGoBack ? (
          <Pressable
            style={styles.iconBtn}
            onPress={() => navigation.goBack()}
            hitSlop={8}
          >
            <Ionicons name="chevron-back" size={20} color="#FFFFFF" />
          </Pressable>
        ) : (
          <View style={styles.iconBtnPlaceholder} />
        )}

        <View style={styles.titleCol}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.subtitle} numberOfLines={2}>
              {subtitle}
            </Text>
          ) : null}
        </View>

        {onRightPress && (rightIcon || rightLabel) ? (
          <Pressable
            style={[styles.iconBtn, rightLabel ? styles.iconBtnLabel : undefined]}
            onPress={onRightPress}
            hitSlop={8}
          >
            {rightIcon ? <Ionicons name={rightIcon} size={18} color="#FFFFFF" /> : null}
            {rightLabel ? <Text style={styles.rightLabel}>{rightLabel}</Text> : null}
          </Pressable>
        ) : (
          <View style={styles.iconBtnPlaceholder} />
        )}
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  hero: {
    paddingHorizontal: 16,
    paddingBottom: 18,
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
    overflow: "hidden",
    position: "relative",
  },
  heroBlob1: {
    position: "absolute",
    top: -28,
    right: -32,
    width: 160,
    height: 160,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  heroBlob2: {
    position: "absolute",
    bottom: -40,
    left: -28,
    width: 130,
    height: 130,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.18)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.3)",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 4,
    paddingHorizontal: 10,
  },
  iconBtnLabel: { width: undefined, paddingHorizontal: 12 },
  iconBtnPlaceholder: { width: 38, height: 38 },
  rightLabel: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
  titleCol: { flex: 1, alignItems: "flex-start" },
  title: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  subtitle: {
    color: "rgba(255,255,255,0.88)",
    fontSize: 12,
    marginTop: 3,
    fontWeight: "500",
    lineHeight: 16,
  },
});
