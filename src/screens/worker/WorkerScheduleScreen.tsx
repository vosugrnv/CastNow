import React, { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import WorkerScreenHeader from "../../components/worker/WorkerScreenHeader";
import {
  workerColors as C,
  workerRadius,
  workerShadowSoft,
} from "../../theme/workerTheme";

type ShiftKey = "morning" | "afternoon" | "evening" | "night";

type DayState = {
  available: boolean;
  shifts: Record<ShiftKey, boolean>;
};

const SHIFT_LABEL: Record<ShiftKey, { label: string; time: string }> = {
  morning: { label: "Sáng", time: "06:00 - 12:00" },
  afternoon: { label: "Chiều", time: "12:00 - 18:00" },
  evening: { label: "Tối", time: "18:00 - 22:00" },
  night: { label: "Đêm", time: "22:00 - 06:00" },
};

const DAYS: { key: string; label: string; sub: string }[] = [
  { key: "mon", label: "T2", sub: "Thứ Hai" },
  { key: "tue", label: "T3", sub: "Thứ Ba" },
  { key: "wed", label: "T4", sub: "Thứ Tư" },
  { key: "thu", label: "T5", sub: "Thứ Năm" },
  { key: "fri", label: "T6", sub: "Thứ Sáu" },
  { key: "sat", label: "T7", sub: "Thứ Bảy" },
  { key: "sun", label: "CN", sub: "Chủ Nhật" },
];

const upcomingShifts = [
  { id: "u1", title: "Dọn dẹp nhà 3 phòng · Quận 7", time: "Hôm nay · 14:30 - 16:30" },
  { id: "u2", title: "Vệ sinh máy lạnh · Thủ Đức", time: "Mai · 09:00 - 10:30" },
];

const initialState: Record<string, DayState> = Object.fromEntries(
  DAYS.map((d, idx) => [
    d.key,
    {
      available: idx < 5,
      shifts: {
        morning: idx < 5,
        afternoon: idx < 5,
        evening: false,
        night: false,
      },
    },
  ]),
);

export default function WorkerScheduleScreen() {
  const insets = useSafeAreaInsets();
  const [state, setState] = useState<Record<string, DayState>>(initialState);
  const [activeDay, setActiveDay] = useState<string>(DAYS[0].key);

  const dayState = state[activeDay];

  const totalActiveDays = useMemo(
    () => DAYS.filter((d) => state[d.key]?.available).length,
    [state],
  );

  const totalShifts = useMemo(() => {
    let count = 0;
    for (const d of DAYS) {
      const ds = state[d.key];
      if (!ds?.available) continue;
      for (const k of Object.keys(SHIFT_LABEL) as ShiftKey[]) {
        if (ds.shifts[k]) count += 1;
      }
    }
    return count;
  }, [state]);

  const toggleAvailable = (dayKey: string) =>
    setState((prev) => ({
      ...prev,
      [dayKey]: { ...prev[dayKey], available: !prev[dayKey].available },
    }));

  const toggleShift = (shift: ShiftKey) =>
    setState((prev) => ({
      ...prev,
      [activeDay]: {
        ...prev[activeDay],
        shifts: {
          ...prev[activeDay].shifts,
          [shift]: !prev[activeDay].shifts[shift],
        },
      },
    }));

  return (
    <View style={styles.safe}>
      <WorkerScreenHeader
        title="Lịch làm việc"
        subtitle="Bật ngày & ca rảnh để nhận việc phù hợp tự động."
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.summaryCard, workerShadowSoft]}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>{totalActiveDays}/7</Text>
            <Text style={styles.summaryLabel}>Ngày bật</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>{totalShifts}</Text>
            <Text style={styles.summaryLabel}>Ca rảnh / tuần</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={[styles.summaryValue, { color: C.primary }]}>96%</Text>
            <Text style={styles.summaryLabel}>Đúng giờ</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Lịch trong tuần</Text>
        <View style={styles.weekRow}>
          {DAYS.map((d) => {
            const isActive = d.key === activeDay;
            const ds = state[d.key];
            return (
              <Pressable
                key={d.key}
                style={[
                  styles.dayChip,
                  isActive && styles.dayChipActive,
                  !ds.available && !isActive && styles.dayChipMuted,
                ]}
                onPress={() => setActiveDay(d.key)}
              >
                <Text
                  style={[
                    styles.dayChipLabel,
                    isActive && styles.dayChipLabelActive,
                    !ds.available && !isActive && styles.dayChipLabelMuted,
                  ]}
                >
                  {d.label}
                </Text>
                <View
                  style={[
                    styles.dayChipDot,
                    ds.available ? styles.dayChipDotActive : styles.dayChipDotInactive,
                  ]}
                />
              </Pressable>
            );
          })}
        </View>

        <View style={[styles.dayCard, workerShadowSoft]}>
          <View style={styles.dayHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.dayTitle}>
                {DAYS.find((d) => d.key === activeDay)?.sub}
              </Text>
              <Text style={styles.daySub}>
                {dayState.available ? "Đang nhận việc" : "Tạm nghỉ"}
              </Text>
            </View>
            <Switch
              value={dayState.available}
              onValueChange={() => toggleAvailable(activeDay)}
              trackColor={{ true: C.primarySoft, false: "#E2E8F0" }}
              thumbColor={dayState.available ? C.primary : "#FFFFFF"}
            />
          </View>

          <View style={styles.shiftList}>
            {(Object.keys(SHIFT_LABEL) as ShiftKey[]).map((sk) => {
              const meta = SHIFT_LABEL[sk];
              const enabled = dayState.shifts[sk];
              const disabled = !dayState.available;
              return (
                <Pressable
                  key={sk}
                  style={[
                    styles.shiftItem,
                    enabled && !disabled && styles.shiftItemActive,
                    disabled && styles.shiftItemDisabled,
                  ]}
                  disabled={disabled}
                  onPress={() => toggleShift(sk)}
                >
                  <View
                    style={[
                      styles.shiftIcon,
                      enabled && !disabled
                        ? { backgroundColor: C.primary }
                        : { backgroundColor: C.surfaceAlt },
                    ]}
                  >
                    <Ionicons
                      name={enabled ? "checkmark" : "ellipse-outline"}
                      size={16}
                      color={enabled && !disabled ? "#FFFFFF" : C.textSubtle}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.shiftLabel,
                        disabled && { color: C.textSubtle },
                      ]}
                    >
                      Ca {meta.label}
                    </Text>
                    <Text style={styles.shiftTime}>{meta.time}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Text style={styles.sectionTitle}>Lịch hẹn sắp tới</Text>
        {upcomingShifts.map((s) => (
          <View key={s.id} style={[styles.shiftCard, workerShadowSoft]}>
            <View style={styles.shiftCardIcon}>
              <MaterialCommunityIcons
                name="calendar-clock"
                size={20}
                color={C.primary}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.shiftCardTitle}>{s.title}</Text>
              <Text style={styles.shiftCardTime}>{s.time}</Text>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 16, paddingTop: 16, gap: 14 },
  summaryCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    paddingVertical: 14,
    paddingHorizontal: 8,
  },
  summaryItem: { flex: 1, alignItems: "center", gap: 4 },
  summaryValue: { color: C.text, fontSize: 18, fontWeight: "900" },
  summaryLabel: { color: C.textMuted, fontSize: 11, fontWeight: "600" },
  summaryDivider: {
    width: StyleSheet.hairlineWidth,
    height: 28,
    backgroundColor: C.border,
  },
  sectionTitle: {
    marginTop: 6,
    color: C.text,
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  weekRow: { flexDirection: "row", gap: 6 },
  dayChip: {
    flex: 1,
    alignItems: "center",
    gap: 4,
    paddingVertical: 12,
    backgroundColor: C.surface,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
  },
  dayChipActive: {
    backgroundColor: C.primary,
    borderColor: C.primary,
  },
  dayChipMuted: { backgroundColor: C.surfaceAlt },
  dayChipLabel: { fontSize: 12, fontWeight: "800", color: C.text },
  dayChipLabelActive: { color: "#FFFFFF" },
  dayChipLabelMuted: { color: C.textSubtle },
  dayChipDot: { width: 6, height: 6, borderRadius: 3 },
  dayChipDotActive: { backgroundColor: C.success },
  dayChipDotInactive: { backgroundColor: C.textSubtle },
  dayCard: {
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    padding: 16,
    gap: 12,
  },
  dayHeader: { flexDirection: "row", alignItems: "center" },
  dayTitle: { color: C.text, fontSize: 15, fontWeight: "800" },
  daySub: { color: C.textMuted, fontSize: 12, marginTop: 2 },
  shiftList: { gap: 8 },
  shiftItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
    backgroundColor: C.surfaceAlt,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
  },
  shiftItemActive: {
    backgroundColor: C.primaryFaint,
    borderColor: C.primarySoft,
  },
  shiftItemDisabled: { opacity: 0.55 },
  shiftIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  shiftLabel: { color: C.text, fontSize: 13, fontWeight: "800" },
  shiftTime: { color: C.textMuted, fontSize: 11, fontWeight: "600", marginTop: 2 },
  shiftCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
  },
  shiftCardIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: C.primaryFaint,
    alignItems: "center",
    justifyContent: "center",
  },
  shiftCardTitle: { color: C.text, fontSize: 13, fontWeight: "800" },
  shiftCardTime: { color: C.textMuted, fontSize: 11, fontWeight: "600", marginTop: 2 },
});
