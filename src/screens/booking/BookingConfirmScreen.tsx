import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { BookingStackParamList } from "../../navigation/BookingStack";
import { bookingShadow, bookingTheme } from "../../theme/bookingTheme";

type Props = NativeStackScreenProps<BookingStackParamList, "BookingConfirm">;

const summaryRows = [
  ["Dịch vụ", "Sửa điện nước"],
  ["Địa chỉ", "12 Trần Hưng Đạo, Hoàn Kiếm"],
  ["Thời gian", "Hôm nay · 09:00 - 10:00"],
  ["Partner / Ekip", "Nguyễn Minh Tâm"],
];

const feeRows = [
  ["Phí dịch vụ", "149.000đ"],
  ["Phí di chuyển", "40.000đ"],
  ["Ưu đãi", "-20.000đ"],
];

export function BookingConfirmScreen({ navigation }: Props) {
  const total = "169.000đ";

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="chevron-back" size={22} color={bookingTheme.colors.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Xác nhận đơn</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Thông tin đơn</Text>
          {summaryRows.map(([label, value]) => (
            <View style={styles.row} key={label}>
              <Text style={styles.rowLabel}>{label}</Text>
              <Text style={styles.rowValue}>{value}</Text>
            </View>
          ))}
        </View>

        <View style={[styles.card, { marginTop: 16 }]}>
          <Text style={styles.cardTitle}>Chi phí</Text>
          {feeRows.map(([label, value]) => (
            <View style={styles.row} key={label}>
              <Text style={styles.rowLabel}>{label}</Text>
              <Text
                style={[
                  styles.rowValue,
                  label === "Ưu đãi" && { color: bookingTheme.colors.success },
                ]}
              >
                {value}
              </Text>
            </View>
          ))}

          <View style={styles.divider} />

          <View style={styles.row}>
            <Text style={styles.totalLabel}>Tổng thanh toán</Text>
            <Text style={styles.totalValue}>{total}</Text>
          </View>
        </View>

        <View style={styles.payCard}>
          <Text style={styles.cardTitle}>Phương thức thanh toán</Text>

          <View style={styles.payMethod}>
            <View style={styles.payLeft}>
              <View style={styles.payIcon}>
                <Ionicons name="wallet-outline" size={22} color={bookingTheme.colors.primary} />
              </View>
              <View>
                <Text style={styles.payTitle}>Tiền mặt</Text>
                <Text style={styles.paySub}>Thanh toán sau khi hoàn thành</Text>
              </View>
            </View>

            <Ionicons name="checkmark-circle" size={24} color={bookingTheme.colors.success} />
          </View>
        </View>

        <Pressable
          style={styles.primaryBtn}
          onPress={() => navigation.navigate("BookingSuccess")}
        >
          <Text style={styles.primaryBtnText}>Xác nhận và thanh toán</Text>
          <Ionicons name="arrow-forward" size={18} color="#fff" />
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: bookingTheme.colors.background },
  content: { padding: bookingTheme.spacing.lg, paddingBottom: 120 },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 18,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: bookingTheme.colors.surface,
    justifyContent: "center",
    alignItems: "center",
  },
  title: {
    fontSize: 30,
    fontWeight: "800",
    color: bookingTheme.colors.text,
  },
  card: {
    backgroundColor: bookingTheme.colors.surface,
    borderRadius: bookingTheme.radius.lg,
    padding: bookingTheme.spacing.md,
    ...bookingShadow,
  },
  payCard: {
    marginTop: 16,
    backgroundColor: bookingTheme.colors.surface,
    borderRadius: bookingTheme.radius.lg,
    padding: bookingTheme.spacing.md,
    ...bookingShadow,
  },
  cardTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: bookingTheme.colors.text,
    marginBottom: 10,
  },
  row: {
    paddingVertical: 11,
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 14,
  },
  rowLabel: {
    flex: 1,
    color: bookingTheme.colors.textSecondary,
    fontSize: 14,
  },
  rowValue: {
    flex: 1,
    textAlign: "right",
    color: bookingTheme.colors.text,
    fontWeight: "700",
    fontSize: 14,
  },
  divider: {
    height: 1,
    backgroundColor: bookingTheme.colors.border,
    marginVertical: 8,
  },
  totalLabel: {
    color: bookingTheme.colors.text,
    fontWeight: "800",
    fontSize: 16,
  },
  totalValue: {
    color: bookingTheme.colors.accent,
    fontWeight: "900",
    fontSize: 18,
  },
  payMethod: {
    marginTop: 4,
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    alignItems: "center",
  },
  payLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  payIcon: {
    width: 50,
    height: 50,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: bookingTheme.colors.primaryTint,
  },
  payTitle: {
    color: bookingTheme.colors.text,
    fontWeight: "800",
    fontSize: 16,
  },
  paySub: {
    marginTop: 4,
    color: bookingTheme.colors.textSecondary,
    fontSize: 13,
  },
  primaryBtn: {
    marginTop: 22,
    backgroundColor: bookingTheme.colors.success,
    borderRadius: bookingTheme.radius.pill,
    paddingVertical: 16,
    paddingHorizontal: 20,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
    ...bookingShadow,
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },
});
