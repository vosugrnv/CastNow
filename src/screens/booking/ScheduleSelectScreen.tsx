import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { dates, timeSlots } from "../../data/bookingMock";
import { BookingStackParamList } from "../../navigation/BookingStack";
import { bookingShadow, bookingTheme } from "../../theme/bookingTheme";

type Props = NativeStackScreenProps<BookingStackParamList, "ScheduleSelect">;

export function ScheduleSelectScreen({ navigation }: Props) {
  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="chevron-back" size={22} color={bookingTheme.colors.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Chọn thời gian</Text>
          </View>
        </View>

        <View style={styles.optionCard}>
          <Text style={styles.cardTitle}>Chọn ngày</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.dateRow}>
              {dates.map((item, index) => {
                const active = index === 0;
                return (
                  <Pressable
                    key={item}
                    style={[styles.dateChip, active && styles.dateChipActive]}
                  >
                    <Text style={[styles.dateChipText, active && styles.dateChipTextActive]}>
                      {item}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        </View>

        <View style={[styles.optionCard, { marginTop: 16 }]}>
          <Text style={styles.cardTitle}>Khung giờ</Text>
          <View style={styles.slotGrid}>
            {timeSlots.map((slot, index) => {
              const active = index === 1;
              return (
                <Pressable
                  key={slot.id}
                  disabled={!slot.available}
                  style={[
                    styles.slotChip,
                    active && styles.slotChipActive,
                    !slot.available && styles.slotChipDisabled,
                  ]}
                >
                  <Text
                    style={[
                      styles.slotText,
                      active && styles.slotTextActive,
                      !slot.available && styles.slotTextDisabled,
                    ]}
                  >
                    {slot.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={[styles.optionCard, { marginTop: 16 }]}>
          <Text style={styles.cardTitle}>Tùy chọn nhanh</Text>
          <View style={styles.quickWrap}>
            {["Làm ngay", "Sau giờ hành chính", "Cuối tuần"].map((item, index) => (
              <Pressable
                key={item}
                style={[styles.quickPill, index === 0 && styles.quickPillActive]}
              >
                <Text
                  style={[styles.quickPillText, index === 0 && styles.quickPillTextActive]}
                >
                  {item}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <Pressable style={styles.primaryBtn} onPress={() => navigation.navigate("WorkerList")}>
          <Text style={styles.primaryBtnText}>Tiếp tục chọn thợ</Text>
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
  optionCard: {
    backgroundColor: bookingTheme.colors.surface,
    borderRadius: bookingTheme.radius.lg,
    padding: bookingTheme.spacing.md,
    ...bookingShadow,
  },
  cardTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: bookingTheme.colors.text,
    marginBottom: 12,
  },
  dateRow: {
    flexDirection: "row",
    gap: 10,
    paddingRight: 10,
  },
  dateChip: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: bookingTheme.radius.pill,
    backgroundColor: bookingTheme.colors.background,
  },
  dateChipActive: {
    backgroundColor: bookingTheme.colors.primaryTint,
  },
  dateChipText: {
    color: bookingTheme.colors.textSecondary,
    fontWeight: "700",
  },
  dateChipTextActive: {
    color: bookingTheme.colors.primary,
  },
  slotGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  slotChip: {
    width: "47.5%",
    paddingVertical: 14,
    borderRadius: bookingTheme.radius.md,
    backgroundColor: bookingTheme.colors.background,
    alignItems: "center",
  },
  slotChipActive: {
    backgroundColor: bookingTheme.colors.accent,
  },
  slotChipDisabled: {
    opacity: 0.45,
  },
  slotText: {
    color: bookingTheme.colors.text,
    fontWeight: "700",
  },
  slotTextActive: {
    color: "#FFFFFF",
  },
  slotTextDisabled: {
    color: bookingTheme.colors.textSecondary,
  },
  quickWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  quickPill: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: bookingTheme.radius.pill,
    backgroundColor: bookingTheme.colors.background,
  },
  quickPillActive: {
    backgroundColor: bookingTheme.colors.mutedGreen,
  },
  quickPillText: {
    color: bookingTheme.colors.textSecondary,
    fontWeight: "700",
  },
  quickPillTextActive: {
    color: bookingTheme.colors.success,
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
