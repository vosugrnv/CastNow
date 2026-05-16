import React, { useMemo, useState } from "react";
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
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import WorkerScreenHeader from "../../components/worker/WorkerScreenHeader";
import {
  workerColors as C,
  workerRadius,
  workerShadowSoft,
} from "../../theme/workerTheme";

type Service = {
  id: string;
  name: string;
  category: string;
  baseRate: number;
  priceUnit: string;
};

type ServiceState = {
  enabled: boolean;
  rate: string;
};

const allServices: Service[] = [
  { id: "s-clean", name: "Dọn dẹp nhà theo giờ", category: "Vệ sinh", baseRate: 80000, priceUnit: "đ/giờ" },
  { id: "s-deep", name: "Tổng vệ sinh nhà", category: "Vệ sinh", baseRate: 350000, priceUnit: "đ/đơn" },
  { id: "s-sofa", name: "Giặt sofa, ghế nệm", category: "Vệ sinh", baseRate: 250000, priceUnit: "đ/đơn" },
  { id: "s-aircond", name: "Vệ sinh máy lạnh", category: "Điện lạnh", baseRate: 180000, priceUnit: "đ/máy" },
  { id: "s-fridge", name: "Sửa tủ lạnh", category: "Điện lạnh", baseRate: 250000, priceUnit: "đ/đơn" },
  { id: "s-elec", name: "Sửa điện nhà", category: "Sửa chữa", baseRate: 200000, priceUnit: "đ/đơn" },
  { id: "s-water", name: "Sửa nước, đường ống", category: "Sửa chữa", baseRate: 220000, priceUnit: "đ/đơn" },
  { id: "s-furn", name: "Lắp ráp nội thất", category: "Lắp đặt", baseRate: 250000, priceUnit: "đ/đơn" },
  { id: "s-paint", name: "Sơn sửa, cải tạo", category: "Lắp đặt", baseRate: 400000, priceUnit: "đ/đơn" },
  { id: "s-move", name: "Chuyển nhà, vận chuyển", category: "Vận chuyển", baseRate: 300000, priceUnit: "đ/giờ" },
  { id: "s-it", name: "Hỗ trợ IT tại nhà", category: "Công nghệ", baseRate: 200000, priceUnit: "đ/đơn" },
];

const categories = ["Tất cả", ...Array.from(new Set(allServices.map((s) => s.category)))];

export default function WorkerServicesScreen() {
  const insets = useSafeAreaInsets();
  const [activeCat, setActiveCat] = useState("Tất cả");
  const [state, setState] = useState<Record<string, ServiceState>>(() => {
    const initial: Record<string, ServiceState> = {};
    for (const s of allServices) {
      initial[s.id] = {
        enabled: ["s-clean", "s-deep", "s-aircond"].includes(s.id),
        rate: String(s.baseRate),
      };
    }
    return initial;
  });

  const filtered = useMemo(
    () =>
      activeCat === "Tất cả"
        ? allServices
        : allServices.filter((s) => s.category === activeCat),
    [activeCat],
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
      Alert.alert("Dịch vụ", "Hãy bật ít nhất 1 dịch vụ để nhận việc.");
      return;
    }
    Alert.alert("Đã lưu", `Bạn đang nhận ${enabledCount} dịch vụ.`);
  };

  return (
    <View style={styles.safe}>
      <WorkerScreenHeader
        title="Dịch vụ đảm nhận"
        subtitle="Bật dịch vụ và set giá tham khảo cho khách."
        rightLabel="Lưu"
        onRightPress={onSave}
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.summary, workerShadowSoft]}>
          <MaterialCommunityIcons name="toolbox-outline" size={22} color={C.primary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.summaryText}>
              Đang nhận {enabledCount}/{allServices.length} dịch vụ
            </Text>
            <Text style={styles.summarySub}>
              Bật càng nhiều dịch vụ, hệ thống càng đề xuất nhiều việc phù hợp.
            </Text>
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
                  <Ionicons
                    name="construct-outline"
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
                  <Text style={styles.rateLabel}>Giá báo:</Text>
                  <TextInput
                    value={item.rate}
                    onChangeText={(t) => setRate(s.id, t)}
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
