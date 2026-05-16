import React, { useMemo, useState } from "react";
import {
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

import WorkerScreenHeader from "../../components/worker/WorkerScreenHeader";
import { useUser } from "../../contexts/UserContext";
import {
  workerColors as C,
  workerRadius,
  workerShadowSoft,
} from "../../theme/workerTheme";

type City = {
  id: string;
  name: string;
  districts: string[];
};

const cities: City[] = [
  {
    id: "hanoi",
    name: "Hà Nội",
    districts: [
      "Cầu Giấy",
      "Đống Đa",
      "Hai Bà Trưng",
      "Hoàn Kiếm",
      "Thanh Xuân",
      "Hà Đông",
      "Nam Từ Liêm",
      "Bắc Từ Liêm",
      "Long Biên",
      "Hoàng Mai",
      "Tây Hồ",
      "Ba Đình",
    ],
  },
  {
    id: "hcm",
    name: "TP.HCM",
    districts: [
      "Quận 1",
      "Quận 3",
      "Quận 4",
      "Quận 5",
      "Quận 7",
      "Quận 10",
      "Quận 11",
      "Quận Bình Thạnh",
      "Quận Phú Nhuận",
      "Quận Tân Bình",
      "Quận Tân Phú",
      "TP. Thủ Đức",
      "Quận Gò Vấp",
    ],
  },
  {
    id: "danang",
    name: "Đà Nẵng",
    districts: ["Hải Châu", "Thanh Khê", "Sơn Trà", "Ngũ Hành Sơn", "Liên Chiểu", "Cẩm Lệ"],
  },
];

const radiusOptions = [3, 5, 10, 15, 20, 30];

export default function WorkerServiceAreaScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useUser();

  const initialCityId = useMemo(() => {
    const c = (user?.workingCity ?? user?.selectedCity ?? "Hà Nội").trim();
    return cities.find((x) => x.name.toLowerCase() === c.toLowerCase())?.id ?? cities[0].id;
  }, [user?.workingCity, user?.selectedCity]);

  const [activeCityId, setActiveCityId] = useState(initialCityId);
  const [selectedDistricts, setSelectedDistricts] = useState<Record<string, Set<string>>>(() => {
    const init: Record<string, Set<string>> = {};
    init[initialCityId] = new Set(
      cities.find((c) => c.id === initialCityId)?.districts.slice(0, 4) ?? [],
    );
    return init;
  });
  const [radiusKm, setRadiusKm] = useState(10);
  const [acceptOutsideCity, setAcceptOutsideCity] = useState(false);
  const [autoExpand, setAutoExpand] = useState(true);

  const activeCity = cities.find((c) => c.id === activeCityId)!;
  const activeSet = selectedDistricts[activeCityId] ?? new Set<string>();

  const toggleDistrict = (d: string) => {
    setSelectedDistricts((prev) => {
      const next = { ...prev };
      const set = new Set(prev[activeCityId] ?? []);
      if (set.has(d)) set.delete(d);
      else set.add(d);
      next[activeCityId] = set;
      return next;
    });
  };

  const totalSelected = useMemo(
    () =>
      Object.values(selectedDistricts).reduce((sum, s) => sum + (s?.size ?? 0), 0),
    [selectedDistricts],
  );

  const onSave = () => {
    if (totalSelected === 0) {
      Alert.alert("Khu vực", "Hãy chọn ít nhất 1 khu vực để nhận việc.");
      return;
    }
    Alert.alert(
      "Đã lưu",
      `Bạn nhận việc tại ${totalSelected} khu vực, bán kính ${radiusKm}km.`,
    );
  };

  return (
    <View style={styles.safe}>
      <WorkerScreenHeader
        title="Khu vực làm việc"
        subtitle="Chọn các quận/huyện và bán kính bạn có thể di chuyển."
        rightLabel="Lưu"
        onRightPress={onSave}
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.summary, workerShadowSoft]}>
          <MaterialCommunityIcons name="map-marker-radius-outline" size={22} color={C.primary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.summaryText}>
              Đang nhận việc tại {totalSelected} khu vực
            </Text>
            <Text style={styles.summarySub}>
              Bán kính tự động {radiusKm}km tính từ vị trí của bạn.
            </Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Tỉnh / Thành phố</Text>
        <View style={styles.cityRow}>
          {cities.map((c) => {
            const active = c.id === activeCityId;
            return (
              <Pressable
                key={c.id}
                style={[styles.cityBtn, active && styles.cityBtnActive]}
                onPress={() => setActiveCityId(c.id)}
              >
                <Text style={[styles.cityText, active && styles.cityTextActive]}>{c.name}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.sectionTitle}>Quận / Huyện tại {activeCity.name}</Text>
        <View style={styles.districtGrid}>
          {activeCity.districts.map((d) => {
            const active = activeSet.has(d);
            return (
              <Pressable
                key={d}
                style={[styles.distChip, active && styles.distChipActive]}
                onPress={() => toggleDistrict(d)}
              >
                <Ionicons
                  name={active ? "checkmark-circle" : "ellipse-outline"}
                  size={14}
                  color={active ? "#FFFFFF" : C.textSubtle}
                />
                <Text style={[styles.distText, active && styles.distTextActive]}>{d}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.sectionTitle}>Bán kính di chuyển</Text>
        <View style={styles.radiusRow}>
          {radiusOptions.map((r) => {
            const active = r === radiusKm;
            return (
              <Pressable
                key={r}
                style={[styles.radiusBtn, active && styles.radiusBtnActive]}
                onPress={() => setRadiusKm(r)}
              >
                <Text style={[styles.radiusText, active && styles.radiusTextActive]}>
                  {r} km
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={[styles.toggleCard, workerShadowSoft]}>
          <View style={styles.toggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.toggleTitle}>Cho phép việc ngoài thành phố</Text>
              <Text style={styles.toggleSub}>
                Nhận việc từ các tỉnh lân cận trong bán kính 30km.
              </Text>
            </View>
            <Switch
              value={acceptOutsideCity}
              onValueChange={setAcceptOutsideCity}
              trackColor={{ true: C.primarySoft, false: "#E2E8F0" }}
              thumbColor={acceptOutsideCity ? C.primary : "#FFFFFF"}
            />
          </View>
          <View style={styles.toggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.toggleTitle}>Tự động mở rộng khi vắng việc</Text>
              <Text style={styles.toggleSub}>
                Sau 30 phút không có việc, tự tăng thêm 5km.
              </Text>
            </View>
            <Switch
              value={autoExpand}
              onValueChange={setAutoExpand}
              trackColor={{ true: C.primarySoft, false: "#E2E8F0" }}
              thumbColor={autoExpand ? C.primary : "#FFFFFF"}
            />
          </View>
        </View>
      </ScrollView>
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
  cityRow: { flexDirection: "row", gap: 8 },
  cityBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: "center",
    backgroundColor: C.surface,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
  },
  cityBtnActive: { backgroundColor: C.primary, borderColor: C.primary },
  cityText: { color: C.textMuted, fontSize: 12, fontWeight: "800" },
  cityTextActive: { color: "#FFFFFF" },

  districtGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  distChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: C.surface,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
  },
  distChipActive: { backgroundColor: C.primary, borderColor: C.primary },
  distText: { color: C.text, fontSize: 12, fontWeight: "700" },
  distTextActive: { color: "#FFFFFF" },

  radiusRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  radiusBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: C.surface,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
  },
  radiusBtnActive: { backgroundColor: C.primary, borderColor: C.primary },
  radiusText: { color: C.textMuted, fontSize: 12, fontWeight: "800" },
  radiusTextActive: { color: "#FFFFFF" },

  toggleCard: {
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    padding: 14,
    gap: 14,
  },
  toggleRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  toggleTitle: { color: C.text, fontSize: 13, fontWeight: "800" },
  toggleSub: { color: C.textMuted, fontSize: 11, fontWeight: "500", marginTop: 2 },
});
