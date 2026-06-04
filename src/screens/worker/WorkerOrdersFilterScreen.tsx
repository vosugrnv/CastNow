import React, { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useLocale } from "../../contexts/LocaleContext";
import WorkerScreenHeader from "../../components/worker/WorkerScreenHeader";
import {
  workerColors as C,
  workerRadius,
  workerShadowSoft,
} from "../../theme/workerTheme";
import type {
  OrdersFilterValue,
  WorkerStackRouteProp,
} from "../../navigation/workerStackTypes";

const cities = ["Hà Nội", "TP.HCM", "Đà Nẵng", "Bình Dương", "Hải Phòng"];
const services = [
  "Vệ sinh",
  "Điện lạnh",
  "Sửa chữa",
  "Lắp đặt",
  "Vận chuyển",
  "Công nghệ",
];
export default function WorkerOrdersFilterScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { t } = useLocale();
  const route = useRoute<WorkerStackRouteProp<"WorkerOrdersFilter">>();

  const scheduleOptions: { id: NonNullable<OrdersFilterValue["scheduleWindow"]>; label: string }[] =
    useMemo(
      () => [
        { id: "any", label: t("worker.ordersFilter.scheduleAny") },
        { id: "today", label: t("worker.ordersFilter.scheduleToday") },
        { id: "tomorrow", label: t("worker.ordersFilter.scheduleTomorrow") },
        { id: "thisWeek", label: t("worker.ordersFilter.scheduleWeek") },
      ],
      [t],
    );

  const budgetPresets = useMemo(
    () => [
      { min: 0, max: 200000, label: t("worker.ordersFilter.budgetUnder200") },
      { min: 200000, max: 500000, label: t("worker.ordersFilter.budget200to500") },
      { min: 500000, max: 1000000, label: t("worker.ordersFilter.budget500to1m") },
      { min: 1000000, max: 999_999_999, label: t("worker.ordersFilter.budgetOver1m") },
    ],
    [t],
  );
  const initial = route.params?.initial;

  const [city, setCity] = useState<string | undefined>(initial?.city);
  const [service, setService] = useState<string | undefined>(initial?.service);
  const [minBudget, setMinBudget] = useState<string>(
    initial?.minBudget ? String(initial.minBudget) : "",
  );
  const [maxBudget, setMaxBudget] = useState<string>(
    initial?.maxBudget ? String(initial.maxBudget) : "",
  );
  const [scheduleWindow, setScheduleWindow] = useState<OrdersFilterValue["scheduleWindow"]>(
    initial?.scheduleWindow ?? "any",
  );
  const [onlyOnline, setOnlyOnline] = useState<boolean>(initial?.onlyOnline ?? true);

  const reset = () => {
    setCity(undefined);
    setService(undefined);
    setMinBudget("");
    setMaxBudget("");
    setScheduleWindow("any");
    setOnlyOnline(true);
  };

  const apply = () => {
    navigation.goBack();
  };

  return (
    <View style={styles.safe}>
      <WorkerScreenHeader
        title={t("worker.ordersFilter.title")}
        subtitle={t("worker.ordersFilter.subtitle")}
        rightLabel={t("worker.ordersFilter.reset")}
        onRightPress={reset}
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.sectionTitle}>{t("worker.ordersFilter.sectionArea")}</Text>
        <View style={styles.chipRow}>
          {cities.map((c) => {
            const active = c === city;
            return (
              <Pressable
                key={c}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setCity(active ? undefined : c)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{c}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.sectionTitle}>{t("worker.ordersFilter.sectionService")}</Text>
        <View style={styles.chipRow}>
          {services.map((s) => {
            const active = s === service;
            return (
              <Pressable
                key={s}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setService(active ? undefined : s)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{s}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.sectionTitle}>{t("worker.ordersFilter.sectionSchedule")}</Text>
        <View style={styles.chipRow}>
          {scheduleOptions.map((o) => {
            const active = o.id === scheduleWindow;
            return (
              <Pressable
                key={o.id}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setScheduleWindow(o.id)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {o.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.sectionTitle}>{t("worker.ordersFilter.sectionBudget")}</Text>
        <View style={styles.chipRow}>
          {budgetPresets.map((b) => {
            const active = Number(minBudget) === b.min && Number(maxBudget) === b.max;
            return (
              <Pressable
                key={b.label}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => {
                  if (active) {
                    setMinBudget("");
                    setMaxBudget("");
                  } else {
                    setMinBudget(String(b.min));
                    setMaxBudget(String(b.max));
                  }
                }}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {b.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.budgetRow}>
          <View style={styles.budgetField}>
            <Text style={styles.budgetLabel}>{t("worker.ordersFilter.budgetMin")}</Text>
            <TextInput
              value={minBudget}
              onChangeText={(val) => setMinBudget(val.replace(/[^\d]/g, ""))}
              keyboardType="numeric"
              placeholder="0"
              placeholderTextColor={C.textSubtle}
              style={styles.budgetInput}
            />
          </View>
          <View style={styles.budgetField}>
            <Text style={styles.budgetLabel}>{t("worker.ordersFilter.budgetMax")}</Text>
            <TextInput
              value={maxBudget}
              onChangeText={(val) => setMaxBudget(val.replace(/[^\d]/g, ""))}
              keyboardType="numeric"
              placeholder={t("worker.ordersFilter.budgetUnlimited")}
              placeholderTextColor={C.textSubtle}
              style={styles.budgetInput}
            />
          </View>
        </View>

        <View style={[styles.switchCard, workerShadowSoft]}>
          <View style={styles.switchIcon}>
            <MaterialCommunityIcons name="lightning-bolt-outline" size={20} color={C.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchTitle}>{t("worker.ordersFilter.openOnlyTitle")}</Text>
            <Text style={styles.switchSub}>{t("worker.ordersFilter.openOnlySub")}</Text>
          </View>
          <Switch
            value={onlyOnline}
            onValueChange={setOnlyOnline}
            trackColor={{ true: C.primarySoft, false: "#E2E8F0" }}
            thumbColor={onlyOnline ? C.primary : "#FFFFFF"}
          />
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Pressable style={[styles.footerBtn, styles.footerSecondary]} onPress={() => navigation.goBack()}>
          <Text style={styles.footerSecondaryText}>{t("common.cancel")}</Text>
        </Pressable>
        <Pressable style={[styles.footerBtn, styles.footerPrimary]} onPress={apply}>
          <Ionicons name="checkmark" size={16} color="#FFFFFF" />
          <Text style={styles.footerPrimaryText}>{t("worker.ordersFilter.apply")}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 16, paddingTop: 16, gap: 10 },
  sectionTitle: {
    color: C.text,
    fontSize: 13,
    fontWeight: "800",
    marginTop: 6,
  },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: C.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
  },
  chipActive: { backgroundColor: C.primary, borderColor: C.primary },
  chipText: { color: C.text, fontSize: 12, fontWeight: "700" },
  chipTextActive: { color: "#FFFFFF" },

  budgetRow: { flexDirection: "row", gap: 10 },
  budgetField: { flex: 1, gap: 6 },
  budgetLabel: { color: C.textMuted, fontSize: 11, fontWeight: "700" },
  budgetInput: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surface,
    paddingHorizontal: 12,
    color: C.text,
    fontWeight: "700",
  },

  switchCard: {
    marginTop: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    padding: 14,
  },
  switchIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: C.primaryFaint,
    alignItems: "center",
    justifyContent: "center",
  },
  switchTitle: { color: C.text, fontSize: 13, fontWeight: "800" },
  switchSub: { color: C.textMuted, fontSize: 11, fontWeight: "500", marginTop: 2 },

  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: C.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.border,
  },
  footerBtn: {
    flex: 1,
    height: 50,
    borderRadius: workerRadius.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  footerSecondary: {
    backgroundColor: C.surfaceAlt,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
  },
  footerSecondaryText: { color: C.text, fontWeight: "800", fontSize: 13 },
  footerPrimary: { backgroundColor: C.primary },
  footerPrimaryText: { color: "#FFFFFF", fontWeight: "800", fontSize: 13 },
});
