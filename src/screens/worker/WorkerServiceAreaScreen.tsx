import React, { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SearchableSelectModal } from "../../components/worker/SearchableSelectModal";
import { useLocale } from "../../contexts/LocaleContext";
import WorkerScreenHeader from "../../components/worker/WorkerScreenHeader";
import { useUser } from "../../contexts/UserContext";
import { VN_PROVINCE_WARDS, type VnProvinceWards } from "../../data/vnProvinceWards";
import { isSupabaseConfigured } from "../../lib/supabase";
import { foldVnCityLabel, vnMetroKeyFromCityLabel } from "../../lib/vnCityMatch";
import { syncPartnerCastingAreaPrefs } from "../../lib/supabaseService";
import {
  loadWorkerServiceAreaPrefs,
  saveWorkerServiceAreaPrefs,
  type WorkerServiceAreaPersisted,
} from "../../lib/workerPartnerPrefs";
import {
  workerColors as C,
  workerRadius,
  workerShadowSoft,
} from "../../theme/workerTheme";

function resolveProvinceFromProfile(city: string): VnProvinceWards {
  const raw = city.trim();
  const metro = vnMetroKeyFromCityLabel(raw);
  if (metro === "hcm") {
    const p = VN_PROVINCE_WARDS.find((x) => foldVnCityLabel(x.name).includes("hochiminh"));
    if (p) return p;
  }
  if (metro === "hanoi") {
    const p = VN_PROVINCE_WARDS.find(
      (x) => foldVnCityLabel(x.name).includes("hanoi") && foldVnCityLabel(x.name).includes("thanhpho"),
    );
    if (p) return p;
  }
  if (metro === "danang") {
    const p = VN_PROVINCE_WARDS.find((x) => foldVnCityLabel(x.name).includes("danang"));
    if (p) return p;
  }
  const f = foldVnCityLabel(raw);
  if (!f) return VN_PROVINCE_WARDS[0];
  const exact = VN_PROVINCE_WARDS.find((p) => foldVnCityLabel(p.name) === f);
  if (exact) return exact;
  const partial = VN_PROVINCE_WARDS.find(
    (p) => foldVnCityLabel(p.name).includes(f) || f.includes(foldVnCityLabel(p.name)),
  );
  return partial ?? VN_PROVINCE_WARDS[0];
}

export default function WorkerServiceAreaScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useLocale();
  const { user } = useUser();

  const initialProvince = useMemo(
    () => resolveProvinceFromProfile(user?.workingCity ?? user?.selectedCity ?? "Hà Nội"),
    [user?.workingCity, user?.selectedCity],
  );

  const [activeProvinceCode, setActiveProvinceCode] = useState(initialProvince.code);
  const [selectedWardsByProvince, setSelectedWardsByProvince] = useState<Record<string, Set<string>>>(
    () => ({ [initialProvince.code]: new Set(initialProvince.wards) }),
  );
  const [provinceModal, setProvinceModal] = useState(false);
  const [wardModal, setWardModal] = useState(false);
  const [autoExpand, setAutoExpand] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const saved = await loadWorkerServiceAreaPrefs();
      if (cancelled) return;
      if (saved) {
        setActiveProvinceCode(saved.provinceCode);
        const nextWards: Record<string, Set<string>> = {};
        for (const [code, arr] of Object.entries(saved.wardsByProvince ?? {})) {
          nextWards[code] = new Set(Array.isArray(arr) ? arr : []);
        }
        setSelectedWardsByProvince(nextWards);
        setAutoExpand(saved.autoExpand === true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const activeProvince = useMemo(
    () => VN_PROVINCE_WARDS.find((p) => p.code === activeProvinceCode) ?? VN_PROVINCE_WARDS[0],
    [activeProvinceCode],
  );

  const activeWardSet = selectedWardsByProvince[activeProvinceCode] ?? new Set<string>();

  const provinceNames = useMemo(() => VN_PROVINCE_WARDS.map((p) => p.name), []);

  const totalSelected = useMemo(
    () =>
      Object.values(selectedWardsByProvince).reduce((sum, s) => sum + (s?.size ?? 0), 0),
    [selectedWardsByProvince],
  );

  const wardTriggerLabel =
    activeWardSet.size === 0
      ? t("worker.serviceArea.wardPickerPlaceholder")
      : t("worker.serviceArea.wardPickerSummary", { count: activeWardSet.size });

  const onSave = async () => {
    if (totalSelected === 0) {
      Alert.alert(t("worker.serviceArea.title"), t("worker.serviceArea.alertMinArea"));
      return;
    }
    const payload: WorkerServiceAreaPersisted = {
      version: 1,
      provinceCode: activeProvince.code,
      provinceName: activeProvince.name,
      wardsByProvince: Object.fromEntries(
        Object.entries(selectedWardsByProvince).map(([code, set]) => [code, Array.from(set ?? [])]),
      ),
      autoExpand,
    };
    try {
      await saveWorkerServiceAreaPrefs(payload);
      const uid = user?.authUid?.trim();
      if (uid && isSupabaseConfigured) {
        void syncPartnerCastingAreaPrefs(uid, payload).catch(() => {});
      }
      Alert.alert(t("worker.common.success"), t("worker.serviceArea.alertSaved", { count: totalSelected }));
    } catch {
      Alert.alert(t("worker.common.error"), t("worker.serviceArea.saveError"));
    }
  };

  return (
    <View style={styles.safe}>
      <WorkerScreenHeader
        title={t("worker.serviceArea.title")}
        subtitle={t("worker.serviceArea.subtitle")}
        rightLabel={t("worker.common.save")}
        onRightPress={onSave}
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.summary, workerShadowSoft]}>
          <MaterialCommunityIcons name="map-marker-outline" size={22} color={C.primary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.summaryText}>
              {t("worker.serviceArea.summaryText", { count: totalSelected })}
            </Text>
            <Text style={styles.summarySub}>{t("worker.serviceArea.summarySub")}</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>{t("worker.serviceArea.sectionCity")}</Text>
        <Pressable style={styles.dropdown} onPress={() => setProvinceModal(true)}>
          <Text style={styles.dropdownText} numberOfLines={2}>
            {activeProvince.name}
          </Text>
          <Ionicons name="chevron-down" size={20} color={C.textMuted} />
        </Pressable>

        <Text style={styles.sectionTitle}>
          {t("worker.serviceArea.sectionDistrict", { city: activeProvince.name })}
        </Text>
        <Pressable style={styles.dropdown} onPress={() => setWardModal(true)}>
          <Text
            style={[styles.dropdownText, activeWardSet.size === 0 && styles.dropdownPlaceholder]}
            numberOfLines={2}
          >
            {wardTriggerLabel}
          </Text>
          <Ionicons name="chevron-down" size={20} color={C.textMuted} />
        </Pressable>

        <View style={[styles.autoExpandRow, workerShadowSoft]}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={styles.autoExpandLabel}>{t("worker.serviceArea.autoExpandLabel")}</Text>
            <Text style={styles.autoExpandHint}>{t("worker.serviceArea.autoExpandHint")}</Text>
          </View>
          <Switch
            value={autoExpand}
            onValueChange={setAutoExpand}
            trackColor={{ false: C.border, true: C.primarySoft }}
            thumbColor={autoExpand ? C.primary : "#f4f3f4"}
          />
        </View>

      </ScrollView>

      <SearchableSelectModal
        visible={provinceModal}
        onClose={() => setProvinceModal(false)}
        title={t("worker.serviceArea.provincePickerTitle")}
        searchPlaceholder={t("worker.serviceArea.searchProvince")}
        emptyText={t("worker.serviceArea.emptySearch")}
        options={provinceNames}
        mode="single"
        selectedSingle={activeProvince.name}
        onSelectSingle={(name) => {
          const p = VN_PROVINCE_WARDS.find((x) => x.name === name);
          if (!p) return;
          setActiveProvinceCode(p.code);
          setSelectedWardsByProvince((prev) => {
            const existing = prev[p.code];
            if (existing && existing.size > 0) return prev;
            return { ...prev, [p.code]: new Set(p.wards) };
          });
        }}
        cancelLabel={t("worker.common.cancel")}
      />

      <SearchableSelectModal
        visible={wardModal}
        onClose={() => setWardModal(false)}
        title={t("worker.serviceArea.wardPickerTitle", { city: activeProvince.name })}
        searchPlaceholder={t("worker.serviceArea.searchWard")}
        emptyText={t("worker.serviceArea.emptySearch")}
        options={activeProvince.wards}
        mode="multiple"
        selectedMulti={activeWardSet}
        onConfirmMulti={(next) => {
          setSelectedWardsByProvince((prev) => ({ ...prev, [activeProvinceCode]: next }));
        }}
        multiToggleAllLabels={{
          selectAll: t("worker.serviceArea.wardSelectAll"),
          deselectAll: t("worker.serviceArea.wardDeselectAll"),
        }}
        confirmLabel={t("worker.serviceArea.selectDone")}
        cancelLabel={t("worker.common.cancel")}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 16, paddingTop: 16, gap: 14 },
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
  sectionTitle: {
    color: C.text,
    fontSize: 14,
    fontWeight: "800",
    marginTop: 6,
  },
  dropdown: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: C.surface,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
  },
  dropdownText: { flex: 1, fontSize: 14, fontWeight: "700", color: C.text },
  dropdownPlaceholder: { color: C.textMuted, fontWeight: "600" },
  autoExpandRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: C.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
    marginTop: 4,
  },
  autoExpandLabel: { color: C.text, fontSize: 14, fontWeight: "800" },
  autoExpandHint: { color: C.textMuted, fontSize: 11, fontWeight: "500", marginTop: 4, lineHeight: 15 },
});
