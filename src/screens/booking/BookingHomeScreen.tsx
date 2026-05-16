import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";

import type { BookingStackParamList } from "../../navigation/BookingStack";
import { bookingShadow, bookingTheme } from "../../theme/bookingTheme";
type Props = {
  navigation: NativeStackNavigationProp<BookingStackParamList>;
};

export function BookingHomeScreen({ navigation }: Props) {
  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <LinearGradient
          colors={[bookingTheme.colors.primary, bookingTheme.colors.primarySoft]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0.9 }}
          style={styles.hero}
        >
          <View style={styles.heroRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroEyebrow}>Tab đặt lịch</Text>
              <Text style={styles.heroTitle}>Đặt thợ tại nhà nhanh và gọn</Text>
              <Text style={styles.heroText}>
                Chọn dịch vụ, thời gian và thợ phù hợp chỉ trong vài bước.
              </Text>
            </View>

            <View style={styles.heroIconWrap}>
              <Ionicons name="calendar-outline" size={28} color="#fff" />
            </View>
          </View>

          <Pressable style={styles.heroCta} onPress={() => navigation.navigate("AddressSelect", {})}>
            <Text style={styles.heroCtaText}>Bắt đầu đặt lịch</Text>
            <Ionicons name="arrow-forward" size={18} color="#fff" />
          </Pressable>
        </LinearGradient>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Bạn sẽ đi qua 4 bước</Text>

          <View style={styles.stepsCard}>
            {[
              ["1", "Chọn dịch vụ"],
              ["2", "Địa chỉ & thời gian"],
              ["3", "Chọn thợ"],
              ["4", "Xác nhận & thanh toán"],
            ].map((item) => (
              <View key={item[0]} style={styles.stepRow}>
                <View style={styles.stepBadge}>
                  <Text style={styles.stepBadgeText}>{item[0]}</Text>
                </View>
                <Text style={styles.stepText}>{item[1]}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Đặt nhanh</Text>

          <View style={styles.quickGrid}>
            {[
              { icon: "flash-outline", label: "Đến ngay" },
              { icon: "time-outline", label: "Đặt trước" },
              { icon: "location-outline", label: "Gần tôi" },
              { icon: "chatbubble-ellipses-outline", label: "Có chat" },
            ].map((item) => (
              <Pressable
                key={item.label}
                style={styles.quickCard}
                onPress={() => navigation.navigate("AddressSelect", {})}
              >
                <View style={styles.quickIcon}>
                  <Ionicons
                    name={item.icon as keyof typeof Ionicons.glyphMap}
                    size={22}
                    color={bookingTheme.colors.primary}
                  />
                </View>
                <Text style={styles.quickLabel}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.bottomHint}>
          <Ionicons
            name="shield-checkmark-outline"
            size={18}
            color={bookingTheme.colors.success}
          />
          <Text style={styles.bottomHintText}>
            Bạn có thể đổi thợ ở bước sau trước khi xác nhận đơn.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: bookingTheme.colors.background,
  },
  content: {
    padding: bookingTheme.spacing.lg,
    paddingBottom: 120,
  },
  hero: {
    borderRadius: bookingTheme.radius.xl,
    padding: bookingTheme.spacing.lg,
    ...bookingShadow,
  },
  heroRow: {
    flexDirection: "row",
    gap: bookingTheme.spacing.md,
  },
  heroEyebrow: {
    color: "#FFF6EA",
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 8,
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "800",
  },
  heroText: {
    color: "#FFF6EA",
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
    maxWidth: "95%",
  },
  heroIconWrap: {
    width: 54,
    height: 54,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.18)",
    justifyContent: "center",
    alignItems: "center",
  },
  heroCta: {
    marginTop: 20,
    backgroundColor: bookingTheme.colors.success,
    borderRadius: bookingTheme.radius.pill,
    paddingVertical: 15,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  heroCtaText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },
  section: {
    marginTop: 22,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: bookingTheme.colors.text,
    marginBottom: 14,
  },
  stepsCard: {
    backgroundColor: bookingTheme.colors.surface,
    borderRadius: bookingTheme.radius.lg,
    padding: bookingTheme.spacing.md,
    gap: 12,
    ...bookingShadow,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  stepBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: bookingTheme.colors.primaryTint,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  stepBadgeText: {
    color: bookingTheme.colors.primary,
    fontSize: 15,
    fontWeight: "800",
  },
  stepText: {
    color: bookingTheme.colors.text,
    fontSize: 15,
    fontWeight: "600",
  },
  quickGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 14,
  },
  quickCard: {
    width: "48%",
    backgroundColor: bookingTheme.colors.surface,
    borderRadius: bookingTheme.radius.lg,
    padding: bookingTheme.spacing.md,
    ...bookingShadow,
  },
  quickIcon: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: bookingTheme.colors.primaryTint,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  quickLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: bookingTheme.colors.text,
  },
  bottomHint: {
    marginTop: 22,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: bookingTheme.colors.surfaceSoft,
    borderRadius: bookingTheme.radius.md,
    padding: 14,
  },
  bottomHintText: {
    flex: 1,
    color: bookingTheme.colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
});
