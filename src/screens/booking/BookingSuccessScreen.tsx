import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { CommonActions } from "@react-navigation/native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { BookingStackParamList } from "../../navigation/BookingStack";
import { bookingShadow, bookingTheme } from "../../theme/bookingTheme";

type Props = NativeStackScreenProps<BookingStackParamList, "BookingSuccess">;

export function BookingSuccessScreen({ navigation }: Props) {
  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.content}>
        <View style={styles.centerCard}>
          <View style={styles.iconWrap}>
            <Ionicons name="checkmark" size={42} color="#fff" />
          </View>

          <Text style={styles.title}>Đặt lịch thành công</Text>
          <Text style={styles.subtitle}>
            Đơn của bạn đã được tạo. Tiếp theo bạn có thể nối sang tab Hoạt động để theo dõi trạng
            thái đơn.
          </Text>

          <View style={styles.infoBox}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Mã đơn</Text>
              <Text style={styles.infoValue}>#BK2409</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Thời gian</Text>
              <Text style={styles.infoValue}>Hôm nay · 09:00</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Partner / Ekip</Text>
              <Text style={styles.infoValue}>Nguyễn Minh Tâm</Text>
            </View>
          </View>

          <Pressable
            style={styles.primaryBtn}
            onPress={() =>
              navigation.dispatch(
                CommonActions.reset({
                  index: 0,
                  routes: [{ name: "AddressSelect", params: {} }],
                }),
              )
            }
          >
            <Text style={styles.primaryBtnText}>Đặt lịch mới</Text>
          </Pressable>

          <Pressable style={styles.secondaryBtn}>
            <Text style={styles.secondaryBtnText}>Sang tab Hoạt động</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: bookingTheme.colors.background,
  },
  content: {
    flex: 1,
    padding: bookingTheme.spacing.lg,
    justifyContent: "center",
  },
  centerCard: {
    backgroundColor: bookingTheme.colors.surface,
    borderRadius: bookingTheme.radius.xl,
    padding: bookingTheme.spacing.xl,
    alignItems: "center",
    ...bookingShadow,
  },
  iconWrap: {
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: bookingTheme.colors.success,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 18,
  },
  title: {
    fontSize: 28,
    fontWeight: "900",
    color: bookingTheme.colors.text,
    textAlign: "center",
  },
  subtitle: {
    marginTop: 10,
    textAlign: "center",
    color: bookingTheme.colors.textSecondary,
    lineHeight: 22,
    fontSize: 15,
  },
  infoBox: {
    marginTop: 20,
    width: "100%",
    backgroundColor: bookingTheme.colors.surfaceSoft,
    borderRadius: bookingTheme.radius.lg,
    padding: bookingTheme.spacing.md,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 9,
    gap: 12,
  },
  infoLabel: {
    color: bookingTheme.colors.textSecondary,
    fontSize: 14,
  },
  infoValue: {
    color: bookingTheme.colors.text,
    fontSize: 14,
    fontWeight: "800",
  },
  primaryBtn: {
    width: "100%",
    marginTop: 22,
    backgroundColor: bookingTheme.colors.accent,
    borderRadius: bookingTheme.radius.pill,
    paddingVertical: 16,
    alignItems: "center",
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 16,
  },
  secondaryBtn: {
    width: "100%",
    marginTop: 12,
    backgroundColor: bookingTheme.colors.primaryTint,
    borderRadius: bookingTheme.radius.pill,
    paddingVertical: 16,
    alignItems: "center",
  },
  secondaryBtnText: {
    color: bookingTheme.colors.primary,
    fontWeight: "800",
    fontSize: 16,
  },
});
