import { useFocusEffect } from "@react-navigation/native";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { AppLocale } from "../../i18n/types";
import { useLocale } from "../../contexts/LocaleContext";
import { useMarketplace, type MarketplaceJob } from "../../contexts/MarketplaceContext";
import { useUser } from "../../contexts/UserContext";
import WorkerScreenHeader from "../../components/worker/WorkerScreenHeader";
import { localizeJobServiceTitle } from "../../lib/localizeJobContent";
import { isSupabaseConfigured, supabase } from "../../lib/supabase";
import {
  createEmptyWeeklySchedule,
  loadWorkerWeeklySchedule,
  saveWorkerWeeklySchedule,
  type WeeklyScheduleState,
  type WorkerDayKey,
  type WorkerShiftKey,
} from "../../lib/workerPartnerPrefs";
import {
  workerColors as C,
  workerRadius,
  workerShadowSoft,
} from "../../theme/workerTheme";

function parseJobScheduleStartMs(schedule: string): number | null {
  const s = schedule.trim();
  const segs = s.split(/\s*[·|]\s*/).map((x) => x.trim());
  const datePart = segs[0] ?? "";
  const timePart = segs[1] ?? "";
  const dm = datePart.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!dm) return null;
  const day = parseInt(dm[1], 10);
  const month = parseInt(dm[2], 10) - 1;
  const year = parseInt(dm[3], 10);
  const tm = timePart.match(/^(\d{1,2}):(\d{2})/);
  if (!tm) return null;
  const hh = parseInt(tm[1], 10);
  const mm = parseInt(tm[2], 10);
  const d = new Date(year, month, day, hh, mm);
  return Number.isNaN(d.getTime()) ? null : d.getTime();
}

function startOfTodayLocalMs(): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function formatUpcomingSubtitle(
  schedule: string,
  startMs: number | null,
  locale: AppLocale,
  t: (key: string) => string,
): string {
  if (startMs == null) {
    const raw = schedule.trim();
    return raw.length > 0 ? raw : "—";
  }
  const d = new Date(startMs);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const day0 = new Date(d);
  day0.setHours(0, 0, 0, 0);
  const diffDays = Math.round((day0.getTime() - today.getTime()) / 86_400_000);
  const hm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  let prefix: string;
  if (diffDays === 0) prefix = t("worker.ordersFilter.scheduleToday");
  else if (diffDays === 1) prefix = t("worker.ordersFilter.scheduleTomorrow");
  else {
    prefix = d.toLocaleDateString(locale === "vi" ? "vi-VN" : "en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  }
  return `${prefix} · ${hm}`;
}

const SHIFT_ORDER: WorkerShiftKey[] = ["morning", "afternoon", "evening", "night"];

export default function WorkerScheduleScreen() {
  const insets = useSafeAreaInsets();
  const { t, locale } = useLocale();
  const { user } = useUser();
  const workerId = user?.authUid?.trim() ?? "";
  const { jobs, bids, refreshMarketplaceRemote } = useMarketplace();

  const [partnerRatingText, setPartnerRatingText] = useState("—");

  const loadPartnerRating = useCallback(async () => {
    const uid = user?.authUid?.trim();
    if (!uid || !isSupabaseConfigured) {
      setPartnerRatingText("—");
      return;
    }
    try {
      const { data, error } = await supabase
        .from("worker_profiles")
        .select("rating")
        .eq("user_id", uid)
        .maybeSingle();
      if (error || data?.rating == null) {
        setPartnerRatingText("—");
        return;
      }
      const r = Number(data.rating);
      setPartnerRatingText(Number.isFinite(r) ? r.toFixed(1) : "—");
    } catch {
      setPartnerRatingText("—");
    }
  }, [user?.authUid]);

  useFocusEffect(
    useCallback(() => {
      void refreshMarketplaceRemote();
      void loadPartnerRating();
    }, [loadPartnerRating, refreshMarketplaceRemote]),
  );

  const SHIFT_LABEL: Record<WorkerShiftKey, { label: string; time: string }> = useMemo(
    () => ({
      morning: { label: t("worker.schedule.shiftMorning"), time: t("worker.schedule.shiftMorningTime") },
      afternoon: { label: t("worker.schedule.shiftAfternoon"), time: t("worker.schedule.shiftAfternoonTime") },
      evening: { label: t("worker.schedule.shiftEvening"), time: t("worker.schedule.shiftEveningTime") },
      night: { label: t("worker.schedule.shiftNight"), time: t("worker.schedule.shiftNightTime") },
    }),
    [t],
  );

  const DAYS: { key: WorkerDayKey; label: string; sub: string }[] = useMemo(() => {
    if (locale === "en") {
      return [
        { key: "mon", label: "Mon", sub: "Monday" },
        { key: "tue", label: "Tue", sub: "Tuesday" },
        { key: "wed", label: "Wed", sub: "Wednesday" },
        { key: "thu", label: "Thu", sub: "Thursday" },
        { key: "fri", label: "Fri", sub: "Friday" },
        { key: "sat", label: "Sat", sub: "Saturday" },
        { key: "sun", label: "Sun", sub: "Sunday" },
      ];
    }
    return [
      { key: "mon", label: "T2", sub: "Thứ Hai" },
      { key: "tue", label: "T3", sub: "Thứ Ba" },
      { key: "wed", label: "T4", sub: "Thứ Tư" },
      { key: "thu", label: "T5", sub: "Thứ Năm" },
      { key: "fri", label: "T6", sub: "Thứ Sáu" },
      { key: "sat", label: "T7", sub: "Thứ Bảy" },
      { key: "sun", label: "CN", sub: "Chủ Nhật" },
    ];
  }, [locale]);

  const upcomingCastingRows = useMemo(() => {
    if (!workerId) return [];

    const awaitingFee = jobs.filter((job) => {
      if (job.status !== "awaiting_partner_fee" || !job.selectedBidId) return false;
      const mb = bids.find((b) => b.jobId === job.id && b.workerId === workerId);
      return mb?.id === job.selectedBidId;
    });
    const assigned = jobs.filter((job) => job.status === "assigned" && job.assignedWorkerId === workerId);

    const byId = new Map<string, MarketplaceJob>();
    for (const j of awaitingFee) byId.set(j.id, j);
    for (const j of assigned) byId.set(j.id, j);

    const startToday = startOfTodayLocalMs();
    const rows = Array.from(byId.values())
      .map((job) => {
        const startMs = parseJobScheduleStartMs(job.schedule);
        return { job, startMs };
      })
      .filter(
        ({ job, startMs }) =>
          job.status === "awaiting_partner_fee" || startMs == null || startMs >= startToday,
      )
      .sort((a, b) => {
        const ta = a.startMs ?? Number.MAX_SAFE_INTEGER;
        const tb = b.startMs ?? Number.MAX_SAFE_INTEGER;
        if (ta !== tb) return ta - tb;
        return a.job.createdAt < b.job.createdAt ? 1 : -1;
      })
      .slice(0, 30)
      .map(({ job, startMs }) => {
        const titleBase = localizeJobServiceTitle(job, locale);
        const code = job.publicCode?.trim();
        const title = code ? `${titleBase} · ${code}` : `${titleBase} · ${job.city}`;
        const time = formatUpcomingSubtitle(job.schedule, startMs, locale, t);
        return { id: job.id, title, time };
      });

    return rows;
  }, [bids, jobs, locale, t, workerId]);

  const [state, setState] = useState<WeeklyScheduleState>(() => createEmptyWeeklySchedule());
  const [activeDay, setActiveDay] = useState<WorkerDayKey>("mon");
  const [hydrated, setHydrated] = useState(false);
  const [saveLoading, setSaveLoading] = useState(false);

  const allShiftsOn = useMemo(
    () => ({ morning: true, afternoon: true, evening: true, night: true }),
    [],
  );
  const allShiftsOff = useMemo(
    () => ({ morning: false, afternoon: false, evening: false, night: false }),
    [],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const loaded = await loadWorkerWeeklySchedule();
      if (cancelled) return;
      if (loaded) setState(loaded);
      setHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const dayState = state[activeDay];

  const totalActiveDays = useMemo(
    () => DAYS.filter((d) => state[d.key]?.available).length,
    [DAYS, state],
  );

  const totalShifts = useMemo(() => {
    let count = 0;
    for (const d of DAYS) {
      const ds = state[d.key];
      if (!ds?.available) continue;
      for (const k of SHIFT_ORDER) {
        if (ds.shifts[k]) count += 1;
      }
    }
    return count;
  }, [DAYS, state]);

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

  const toggleShift = (shift: WorkerShiftKey) =>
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

  const allShiftsSelectedForActiveDay = SHIFT_ORDER.every((k) => dayState.shifts[k]);

  const toggleAllShiftsForActiveDay = () => {
    setState((prev) => {
      const ds = prev[activeDay];
      const allSel = SHIFT_ORDER.every((k) => ds.shifts[k]);
      return {
        ...prev,
        [activeDay]: {
          ...ds,
          shifts: allSel ? allShiftsOff : allShiftsOn,
        },
      };
    });
  };

  const handleSaveSchedule = useCallback(async () => {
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

  return (
    <View style={styles.safe}>
      <WorkerScreenHeader
        title={t("worker.schedule.title")}
        subtitle={t("worker.schedule.subtitle")}
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.summaryCard, workerShadowSoft]}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>{totalActiveDays}/7</Text>
            <Text style={styles.summaryLabel}>{t("worker.schedule.summaryDaysOn")}</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>{totalShifts}</Text>
            <Text style={styles.summaryLabel}>{t("worker.schedule.summaryShifts")}</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={[styles.summaryValue, { color: C.primary }]}>{partnerRatingText}</Text>
            <Text style={styles.summaryLabel}>{t("worker.schedule.summaryRating")}</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>{t("worker.schedule.sectionWeek")}</Text>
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
                {dayState.available ? t("worker.schedule.statusAccepting") : t("worker.schedule.statusPaused")}
              </Text>
            </View>
            <Switch
              value={dayState.available}
              onValueChange={() => toggleAvailable(activeDay)}
              trackColor={{ true: C.primarySoft, false: "#E2E8F0" }}
              thumbColor={dayState.available ? C.primary : "#FFFFFF"}
            />
          </View>

          {dayState.available ? (
            <Pressable style={styles.shiftToggleAll} onPress={toggleAllShiftsForActiveDay}>
              <Text style={styles.shiftToggleAllText}>
                {SHIFT_ORDER.every((k) => dayState.shifts[k])
                  ? t("worker.schedule.shiftDeselectAll")
                  : t("worker.schedule.shiftSelectAll")}
              </Text>
            </Pressable>
          ) : null}

          <View style={styles.shiftList}>
            {(SHIFT_ORDER).map((sk) => {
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
                      {t("worker.schedule.shiftSlotLabel", { name: meta.label })}
                    </Text>
                    <Text style={styles.shiftTime}>{meta.time}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Text style={styles.sectionTitle}>{t("worker.schedule.sectionUpcoming")}</Text>
        {upcomingCastingRows.length === 0 ? (
          <Text style={styles.upcomingEmpty}>{t("worker.schedule.upcomingEmpty")}</Text>
        ) : (
          upcomingCastingRows.map((s) => (
            <View key={s.id} style={[styles.shiftCard, workerShadowSoft]}>
              <View style={styles.shiftCardIcon}>
                <MaterialCommunityIcons name="calendar-clock" size={20} color={C.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.shiftCardTitle}>{s.title}</Text>
                <Text style={styles.shiftCardTime}>{s.time}</Text>
              </View>
            </View>
          ))
        )}

        <Pressable
          style={[styles.saveBtn, (!hydrated || saveLoading) && styles.saveBtnDisabled]}
          disabled={!hydrated || saveLoading}
          onPress={() => void handleSaveSchedule()}
        >
          {saveLoading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.saveBtnText}>{t("worker.schedule.saveCta")}</Text>
          )}
        </Pressable>
        <Text style={styles.saveHint}>{t("worker.schedule.saveHint")}</Text>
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
  shiftToggleAll: { alignSelf: "flex-start", paddingVertical: 4, paddingHorizontal: 2, marginBottom: 4 },
  shiftToggleAllText: { fontSize: 14, fontWeight: "800", color: C.primary },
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
  upcomingEmpty: {
    color: C.textMuted,
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 19,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  saveBtn: {
    marginTop: 8,
    backgroundColor: C.primary,
    borderRadius: workerRadius.pill,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 52,
  },
  saveBtnDisabled: { opacity: 0.5 },
  saveBtnText: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  saveHint: {
    fontSize: 12,
    color: C.textMuted,
    textAlign: "center",
    marginTop: 8,
    lineHeight: 17,
  },
});
