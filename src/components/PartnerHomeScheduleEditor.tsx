import { useFocusEffect } from "@react-navigation/native";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  DeviceEventEmitter,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import type { AppLocale } from "../i18n/types";
import { useLocale } from "../contexts/LocaleContext";
import {
  WORKER_PARTNER_PREFS_CHANGED,
  createEmptyWeeklySchedule,
  loadWorkerWeeklySchedule,
  saveWorkerWeeklySchedule,
  type WeeklyScheduleState,
  type WorkerDayKey,
  type WorkerShiftKey,
} from "../lib/workerPartnerPrefs";

const SHIFT_ORDER: WorkerShiftKey[] = ["morning", "afternoon", "evening", "night"];

/** Màu nền/viền nhạt cho chip & chấm chú thích — chữ ca bật dùng màu tối để dễ đọc. */
const SHIFT_THEME: Record<WorkerShiftKey, { fill: string; border: string; onText: string }> = {
  morning: { fill: "#CFFAF1", border: "#7DD3C0", onText: "#0F766E" },
  afternoon: { fill: "#FEF9C3", border: "#F5D565", onText: "#B45309" },
  evening: { fill: "#EDE9FE", border: "#C4B5FD", onText: "#6D28D9" },
  night: { fill: "#E8EEF4", border: "#B8C4D4", onText: "#475569" },
};

function buildDayRows(locale: AppLocale): { key: WorkerDayKey; label: string }[] {
  if (locale === "en") {
    return [
      { key: "mon", label: "Mon" },
      { key: "tue", label: "Tue" },
      { key: "wed", label: "Wed" },
      { key: "thu", label: "Thu" },
      { key: "fri", label: "Fri" },
      { key: "sat", label: "Sat" },
      { key: "sun", label: "Sun" },
    ];
  }
  return [
    { key: "mon", label: "T2" },
    { key: "tue", label: "T3" },
    { key: "wed", label: "T4" },
    { key: "thu", label: "T5" },
    { key: "fri", label: "T6" },
    { key: "sat", label: "T7" },
    { key: "sun", label: "CN" },
  ];
}

type Props = {
  /** Mở màn Lịch làm việc đầy đủ (đơn sắp tới, đánh giá…) — không bắt buộc để chỉnh ca. */
  onOpenFullSchedule?: () => void;
};

/**
 * Chỉnh & lưu lịch ca tuần trên Trang chủ — cùng `WeeklyScheduleState` + `saveWorkerWeeklySchedule` với `WorkerScheduleScreen`.
 */
export function PartnerHomeScheduleEditor({ onOpenFullSchedule }: Props) {
  const { t, locale } = useLocale();
  const [state, setState] = useState<WeeklyScheduleState>(() => createEmptyWeeklySchedule());
  const [hydrated, setHydrated] = useState(false);
  const [saveLoading, setSaveLoading] = useState(false);

  const dayRows = useMemo(() => buildDayRows(locale), [locale]);

  const shiftAbbr = useMemo(
    () => ({
      morning: t("home.shiftAbbrMorning"),
      afternoon: t("home.shiftAbbrAfternoon"),
      evening: t("home.shiftAbbrEvening"),
      night: t("home.shiftAbbrNight"),
    }),
    [t],
  );

  /** Chú thích đầy đủ (Sáng / Chiều / Tối / Đêm) — khớp màn Lịch làm việc. */
  const shiftLegendNames = useMemo(
    () => ({
      morning: t("worker.schedule.shiftMorning"),
      afternoon: t("worker.schedule.shiftAfternoon"),
      evening: t("worker.schedule.shiftEvening"),
      night: t("worker.schedule.shiftNight"),
    }),
    [t],
  );

  const allShiftsOn = useMemo(
    () => ({ morning: true, afternoon: true, evening: true, night: true }),
    [],
  );
  const allShiftsOff = useMemo(
    () => ({ morning: false, afternoon: false, evening: false, night: false }),
    [],
  );

  const hydrate = useCallback(async () => {
    const loaded = await loadWorkerWeeklySchedule();
    setState(loaded ?? createEmptyWeeklySchedule());
    setHydrated(true);
  }, []);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useFocusEffect(
    useCallback(() => {
      void hydrate();
    }, [hydrate]),
  );

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(WORKER_PARTNER_PREFS_CHANGED, () => {
      void hydrate();
    });
    return () => sub.remove();
  }, [hydrate]);

  const totalActiveDays = useMemo(
    () => dayRows.filter((d) => state[d.key]?.available).length,
    [dayRows, state],
  );

  const totalShifts = useMemo(() => {
    let count = 0;
    for (const d of dayRows) {
      const ds = state[d.key];
      if (!ds?.available) continue;
      for (const k of SHIFT_ORDER) {
        if (ds.shifts[k]) count += 1;
      }
    }
    return count;
  }, [dayRows, state]);

  const toggleAvailable = (dayKey: WorkerDayKey) =>
    setState((prev) => {
      const cur = prev[dayKey];
      const nextAvail = !cur.available;
      return {
        ...prev,
        [dayKey]: {
          available: nextAvail,
          shifts: nextAvail ? allShiftsOn : allShiftsOff,
        },
      };
    });

  const toggleShift = (dayKey: WorkerDayKey, shift: WorkerShiftKey) =>
    setState((prev) => {
      const ds = prev[dayKey];
      if (!ds.available) return prev;
      return {
        ...prev,
        [dayKey]: {
          ...ds,
          shifts: {
            ...ds.shifts,
            [shift]: !ds.shifts[shift],
          },
        },
      };
    });

  const handleSave = useCallback(async () => {
    if (!hydrated || saveLoading) return;
    setSaveLoading(true);
    try {
      await saveWorkerWeeklySchedule(state);
      Alert.alert(t("worker.common.success"), t("worker.schedule.saveSuccess"));
    } catch {
      Alert.alert(t("worker.common.error"), t("worker.schedule.saveError"));
    } finally {
      setSaveLoading(false);
    }
  }, [hydrated, saveLoading, state, t]);

  if (!hydrated) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator size="large" color="#4F46E5" />
        <Text style={styles.loadingText}>{t("common.loading")}</Text>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.summaryStrip}>
        <View style={styles.summaryCell}>
          <Text style={styles.summaryValue}>
            {totalActiveDays}/7
          </Text>
          <Text style={styles.summaryLabel}>{t("worker.schedule.summaryDaysOn")}</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryCell}>
          <Text style={styles.summaryValue}>{totalShifts}</Text>
          <Text style={styles.summaryLabel}>{t("worker.schedule.summaryShifts")}</Text>
        </View>
      </View>

      <View style={styles.legendBar}>
        {SHIFT_ORDER.map((sk) => (
          <View key={sk} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: SHIFT_THEME[sk].fill, borderColor: SHIFT_THEME[sk].border }]} />
            <Text style={styles.legendText} numberOfLines={1}>
              {shiftLegendNames[sk]}
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.rows}>
        {dayRows.map(({ key, label }) => {
          const ds = state[key];
          return (
            <View key={key} style={[styles.dayRow, ds.available && styles.dayRowOn]}>
              <Text style={styles.dayLabel}>{label}</Text>
              <View style={styles.chipRow}>
                {SHIFT_ORDER.map((sk) => {
                  const on = ds.available && ds.shifts[sk];
                  return (
                    <Pressable
                      key={sk}
                      disabled={!ds.available}
                      onPress={() => toggleShift(key, sk)}
                      style={({ pressed }) => [
                        styles.chip,
                        !ds.available && styles.chipDisabled,
                        on && {
                          backgroundColor: SHIFT_THEME[sk].fill,
                          borderColor: SHIFT_THEME[sk].border,
                        },
                        !on && ds.available && styles.chipIdle,
                        pressed && ds.available && styles.chipPressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          on && { color: SHIFT_THEME[sk].onText },
                        ]}
                      >
                        {shiftAbbr[sk]}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Switch
                value={ds.available}
                onValueChange={() => toggleAvailable(key)}
                trackColor={{ true: "rgba(165, 180, 252, 0.55)", false: "#E8ECF2" }}
                thumbColor="#FFFFFF"
                ios_backgroundColor="#E8ECF2"
              />
            </View>
          );
        })}
      </View>

      <Pressable
        style={[styles.saveBtn, (!hydrated || saveLoading) && styles.saveBtnDisabled]}
        disabled={!hydrated || saveLoading}
        onPress={() => void handleSave()}
      >
        {saveLoading ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <>
            <MaterialCommunityIcons name="content-save-outline" size={20} color="#FFFFFF" />
            <Text style={styles.saveBtnText}>{t("worker.schedule.saveCta")}</Text>
          </>
        )}
      </Pressable>

      <Text style={styles.saveHint}>{t("worker.schedule.saveHint")}</Text>

      {onOpenFullSchedule ? (
        <Pressable onPress={onOpenFullSchedule} style={styles.fullLink}>
          <Text style={styles.fullLinkText}>{t("home.shiftFullScheduleLink")}</Text>
          <MaterialCommunityIcons name="open-in-new" size={16} color="#6366F1" />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 12,
  },
  summaryStrip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F1F5F9",
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  summaryCell: { flex: 1, alignItems: "center", gap: 4 },
  summaryValue: { fontSize: 18, fontWeight: "900", color: "#0F172A" },
  summaryLabel: { fontSize: 11, fontWeight: "600", color: "#64748B", textAlign: "center" },
  summaryDivider: {
    width: StyleSheet.hairlineWidth,
    height: 28,
    backgroundColor: "#CBD5E1",
  },
  legendBar: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    columnGap: 10,
    rowGap: 8,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    maxWidth: "48%",
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1,
  },
  legendText: { fontSize: 11, fontWeight: "700", color: "#475569", flexShrink: 1 },
  rows: {
    gap: 8,
  },
  dayRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 10,
    backgroundColor: "#F8FAFC",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  dayRowOn: {
    backgroundColor: "#F5F7FF",
    borderColor: "rgba(129, 140, 248, 0.35)",
  },
  dayLabel: {
    width: 32,
    fontSize: 14,
    fontWeight: "900",
    color: "#1E293B",
    textAlign: "center",
  },
  chipRow: {
    flex: 1,
    flexDirection: "row",
    gap: 6,
    justifyContent: "space-between",
  },
  chip: {
    flex: 1,
    minHeight: 40,
    maxWidth: 52,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
  },
  chipIdle: {
    backgroundColor: "#FFFFFF",
    borderColor: "#E2E8F0",
  },
  chipDisabled: {
    opacity: 0.45,
    backgroundColor: "#F1F5F9",
  },
  chipPressed: {
    opacity: 0.88,
  },
  chipText: {
    fontSize: 12,
    fontWeight: "900",
    color: "#94A3B8",
  },
  saveBtn: {
    marginTop: 4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#4F46E5",
    paddingVertical: 14,
    borderRadius: 999,
  },
  saveBtnDisabled: {
    opacity: 0.55,
  },
  saveBtnText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 15,
  },
  saveHint: {
    fontSize: 11,
    lineHeight: 16,
    color: "#64748B",
    fontWeight: "500",
    textAlign: "center",
    paddingHorizontal: 4,
  },
  fullLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 8,
  },
  fullLinkText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#6366F1",
  },
  loadingWrap: {
    minHeight: 160,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingVertical: 24,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#64748B",
  },
});
