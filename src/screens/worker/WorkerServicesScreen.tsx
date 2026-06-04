import React, { useCallback, useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  CASTNOW_SERVICES,
  CASTNOW_SERVICE_GROUPS,
  castnowCategoryLabelForServiceId,
  castnowServiceDisplayTitle,
} from "../../data/castnowServices";
import { useLocale } from "../../contexts/LocaleContext";
import WorkerScreenHeader from "../../components/worker/WorkerScreenHeader";
import {
  workerColors as C,
  workerRadius,
  workerShadowSoft,
} from "../../theme/workerTheme";

/** Giá tham khảo mặc định (VNĐ/buổi) — chỉ gợi ý trên UI, không đồng bộ backend. */
const DEFAULT_REFERENCE_RATE_VND: Record<string, number> = {
  "1": 2800000,
  "2": 2200000,
  "3": 3200000,
  "4": 3500000,
  "5": 4000000,
  "6": 2600000,
  "7": 3000000,
  "8": 2400000,
};

type ServiceRow = {
  id: string;
  name: string;
  category: string;
  baseRate: number;
  priceUnit: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
};

type ServiceState = {
  enabled: boolean;
  rate: string;
};

export default function WorkerServicesScreen() {
  const insets = useSafeAreaInsets();
  const { t, locale } = useLocale();
  const allLabel = t("worker.common.all");

  const allServices: ServiceRow[] = useMemo(() => {
    const unit = locale === "en" ? "VND/shoot" : "đ/buổi";
    return CASTNOW_SERVICES.map((s) => ({
      id: s.id,
      name: castnowServiceDisplayTitle(s, locale),
      category: castnowCategoryLabelForServiceId(s.id, locale),
      baseRate: DEFAULT_REFERENCE_RATE_VND[s.id] ?? 2500000,
      priceUnit: unit,
      icon: s.icon,
    }));
  }, [locale]);

  const categories = useMemo(
    () => [
      allLabel,
      ...CASTNOW_SERVICE_GROUPS.map((g) => (locale === "en" ? g.titleEn : g.title)),
    ],
    [allLabel, locale],
  );

  const [activeCat, setActiveCat] = useState(allLabel);
  const [state, setState] = useState<Record<string, ServiceState>>(() => {
    const initial: Record<string, ServiceState> = {};
    for (const s of CASTNOW_SERVICES) {
      const rate = DEFAULT_REFERENCE_RATE_VND[s.id] ?? 2500000;
      initial[s.id] = {
        enabled: ["1", "2", "5"].includes(s.id),
        rate: String(rate),
      };
    }
    return initial;
  });

  const filtered = useMemo(
    () =>
      activeCat === allLabel
        ? allServices
        : allServices.filter((s) => s.category === activeCat),
    [activeCat, allLabel, allServices],
  );

  const enabledCount = Object.values(state).filter((s) => s.enabled).length;

  const toggle = (id: string) =>
    setState((prev) => ({
      ...prev,
      [id]: { ...prev[id], enabled: !prev[id].enabled },
    }));

  const setRate = (id: string, val: string) =>
    setState((prev) => ({ ...prev, [id]: { ...prev[id], rate: val.replace(/[^\d]/g, "") } }));

  const onSave = () => {
    if (enabledCount === 0) {
      Alert.alert(t("worker.services.title"), t("worker.services.alertMinOne"));
      return;
    }
    Alert.alert(t("worker.common.success"), t("worker.services.alertSaved", { count: enabledCount }));
  };

  return (
    <View style={styles.safe}>
      <WorkerScreenHeader
        title={t("worker.services.title")}
        subtitle={t("worker.services.subtitle")}
        rightLabel={t("worker.common.save")}
        onRightPress={onSave}
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.summary, workerShadowSoft]}>
          <MaterialCommunityIcons name="camera-outline" size={22} color={C.primary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.summaryText}>
              {t("worker.services.summaryText", {
                enabled: enabledCount,
                total: allServices.length,
              })}
            </Text>
            <Text style={styles.summarySub}>{t("worker.services.summarySub")}</Text>
          </View>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabBar}>
          {categories.map((c) => {
            const active = c === activeCat;
            return (
              <Pressable
                key={c}
                style={[styles.tabBtn, active && styles.tabBtnActive]}
                onPress={() => setActiveCat(c)}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>{c}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {filtered.map((s) => {
          const item = state[s.id];
          return (
            <View key={s.id} style={[styles.card, workerShadowSoft]}>
              <View style={styles.cardTopRow}>
                <View style={[styles.iconWrap, item.enabled && { backgroundColor: C.primary }]}>
                  <MaterialCommunityIcons
                    name={s.icon}
                    size={18}
                    color={item.enabled ? "#FFFFFF" : C.primary}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{s.name}</Text>
                  <Text style={styles.cardSub}>{s.category}</Text>
                </View>
                <Switch
                  value={item.enabled}
                  onValueChange={() => toggle(s.id)}
                  trackColor={{ true: C.primarySoft, false: "#E2E8F0" }}
                  thumbColor={item.enabled ? C.primary : "#FFFFFF"}
                />
              </View>

              {item.enabled ? (
                <View style={styles.rateRow}>
                  <Text style={styles.rateLabel}>{t("worker.services.rateLabel")}</Text>
                  <TextInput
                    value={item.rate}
                    onChangeText={(txt) => setRate(s.id, txt)}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor={C.textSubtle}
                    style={styles.rateInput}
                  />
                  <Text style={styles.rateUnit}>{s.priceUnit}</Text>
                </View>
              ) : null}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 16, paddingTop: 16, gap: 12 },

  summary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: C.primaryFaint,
    borderRadius: workerRadius.lg,
    padding: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.primarySoft,
  },
  summaryText: { color: C.text, fontSize: 13, fontWeight: "800" },
  summarySub: { color: C.textMuted, fontSize: 11, fontWeight: "500", marginTop: 2 },

  tabBar: { gap: 6, paddingVertical: 4, paddingRight: 10 },
  tabBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: C.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
  },
  tabBtnActive: { backgroundColor: C.primary, borderColor: C.primary },
  tabText: { color: C.textMuted, fontSize: 12, fontWeight: "800" },
  tabTextActive: { color: "#FFFFFF" },

  card: {
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    padding: 14,
    gap: 10,
  },
  cardTopRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: C.primaryFaint,
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitle: { color: C.text, fontSize: 13, fontWeight: "800" },
  cardSub: { color: C.textMuted, fontSize: 11, fontWeight: "600", marginTop: 2 },

  rateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.divider,
  },
  rateLabel: { color: C.textMuted, fontSize: 12, fontWeight: "700" },
  rateInput: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surfaceAlt,
    paddingHorizontal: 10,
    color: C.text,
    fontWeight: "800",
  },
  rateUnit: { color: C.textMuted, fontSize: 12, fontWeight: "700" },
});
