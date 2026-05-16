import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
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

type Field = {
  key: string;
  label: string;
  placeholder: string;
  multiline?: boolean;
  keyboard?: "default" | "phone-pad" | "numeric";
};

const fields: Field[] = [
  { key: "displayName", label: "Tên hiển thị", placeholder: "VD: Anh Phúc - Vệ sinh máy lạnh" },
  { key: "phone", label: "Số điện thoại", placeholder: "0xxxxxxxxx", keyboard: "phone-pad" },
  { key: "headline", label: "Slogan ngắn", placeholder: "VD: Tận tâm, đúng giờ, có sẵn dụng cụ" },
  {
    key: "bio",
    label: "Giới thiệu",
    placeholder: "Mô tả 1-2 đoạn về kinh nghiệm, thế mạnh, cam kết với khách...",
    multiline: true,
  },
  { key: "experience", label: "Số năm kinh nghiệm", placeholder: "VD: 5", keyboard: "numeric" },
];

export default function WorkerJobProfileScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useUser();

  const [values, setValues] = useState<Record<string, string>>({
    displayName: "",
    phone: "",
    headline: "Tận tâm, đúng giờ, đầy đủ dụng cụ",
    bio:
      "Tôi đã có nhiều năm kinh nghiệm trong các dịch vụ gia đình. Cam kết hoàn thành đúng cam kết và bảo hành công việc.",
    experience: "5",
  });

  useEffect(() => {
    setValues((prev) => ({
      ...prev,
      displayName: prev.displayName || user?.displayName || "",
      phone: prev.phone || user?.phoneNumber || "",
    }));
  }, [user?.displayName, user?.phoneNumber]);

  const onChange = (key: string, val: string) =>
    setValues((prev) => ({ ...prev, [key]: val }));

  const stats = useMemo(
    () => [
      { label: "Đơn hoàn thành", value: "562" },
      { label: "Đánh giá", value: "4.8★" },
      { label: "Hạng", value: "Gold" },
      { label: "Đúng giờ", value: "96%" },
    ],
    [],
  );

  const portfolio = [
    "https://images.unsplash.com/photo-1581578017093-cd30fce4eeb7?q=80&w=600&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1581094651181-35942459ef62?q=80&w=600&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1581094271901-8022df4466f9?q=80&w=600&auto=format&fit=crop",
  ];

  const onSave = () => {
    if (!values.displayName.trim() || values.displayName.trim().length < 2) {
      Alert.alert("Hồ sơ", "Tên hiển thị tối thiểu 2 ký tự.");
      return;
    }
    Alert.alert("Đã lưu", "Hồ sơ công việc đã được cập nhật.");
  };

  return (
    <View style={styles.safe}>
      <WorkerScreenHeader
        title="Hồ sơ công việc"
        subtitle="Hồ sơ rõ ràng giúp khách yên tâm chốt việc nhanh hơn."
        rightLabel="Lưu"
        onRightPress={onSave}
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.headCard, workerShadowSoft]}>
          <View style={styles.avatarRing}>
            <View style={styles.avatar}>
              {user?.avatarUri ? (
                <Image source={{ uri: user.avatarUri }} style={styles.avatarImg} />
              ) : (
                <MaterialCommunityIcons name="account" size={36} color="#CBD5E1" />
              )}
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.headName}>
              {values.displayName || "Partner CastNow"}
            </Text>
            <Text style={styles.headHeadline} numberOfLines={2}>
              {values.headline}
            </Text>
            <View style={styles.verifyRow}>
              <Ionicons name="shield-checkmark" size={14} color={C.success} />
              <Text style={styles.verifyText}>Đã xác thực CCCD</Text>
            </View>
          </View>
        </View>

        <View style={styles.statsRow}>
          {stats.map((s) => (
            <View key={s.label} style={[styles.statCard, workerShadowSoft]}>
              <Text style={styles.statValue}>{s.value}</Text>
              <Text style={styles.statLabel}>{s.label}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Thông tin hồ sơ</Text>
        <View style={[styles.formCard, workerShadowSoft]}>
          {fields.map((f) => (
            <View key={f.key} style={styles.field}>
              <Text style={styles.fieldLabel}>{f.label}</Text>
              <TextInput
                value={values[f.key] ?? ""}
                onChangeText={(t) => onChange(f.key, t)}
                placeholder={f.placeholder}
                placeholderTextColor={C.textSubtle}
                keyboardType={f.keyboard ?? "default"}
                multiline={f.multiline}
                style={[styles.input, f.multiline && styles.inputMulti]}
              />
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Ảnh thực tế công việc</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
          {portfolio.map((uri) => (
            <Image key={uri} source={{ uri }} style={styles.portfolio} />
          ))}
          <Pressable
            style={styles.uploadBtn}
            onPress={() => Alert.alert("Hồ sơ", "Tính năng tải ảnh sẽ kết nối camera/album.")}
          >
            <Ionicons name="add" size={26} color={C.primary} />
            <Text style={styles.uploadText}>Thêm ảnh</Text>
          </Pressable>
        </ScrollView>

        <Pressable style={styles.saveBtn} onPress={onSave}>
          <Ionicons name="checkmark-circle" size={17} color="#FFFFFF" />
          <Text style={styles.saveText}>Lưu hồ sơ</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 16, paddingTop: 16, gap: 14 },

  headCard: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: C.surface,
    borderRadius: workerRadius.xl,
    padding: 14,
  },
  avatarRing: {
    padding: 3,
    borderRadius: 999,
    backgroundColor: C.primarySoft,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 3,
    borderColor: "#FFFFFF",
  },
  avatarImg: { width: 64, height: 64, borderRadius: 32 },
  headName: { color: C.text, fontSize: 16, fontWeight: "800" },
  headHeadline: { color: C.textMuted, fontSize: 12, fontWeight: "600", marginTop: 2 },
  verifyRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6 },
  verifyText: { color: C.success, fontSize: 11, fontWeight: "800" },

  statsRow: { flexDirection: "row", gap: 8 },
  statCard: {
    flex: 1,
    backgroundColor: C.surface,
    borderRadius: 14,
    padding: 10,
    alignItems: "center",
    gap: 4,
  },
  statValue: { color: C.text, fontSize: 14, fontWeight: "900" },
  statLabel: { color: C.textMuted, fontSize: 10, fontWeight: "700" },

  sectionTitle: { color: C.text, fontSize: 14, fontWeight: "800", marginTop: 6 },

  formCard: {
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    padding: 14,
    gap: 12,
  },
  field: { gap: 6 },
  fieldLabel: { color: C.text, fontSize: 12, fontWeight: "700" },
  input: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surfaceAlt,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: C.text,
    fontSize: 13,
    fontWeight: "600",
  },
  inputMulti: { minHeight: 92, textAlignVertical: "top" },

  portfolio: {
    width: 130,
    height: 130,
    borderRadius: 14,
    backgroundColor: C.surfaceAlt,
  },
  uploadBtn: {
    width: 130,
    height: 130,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: C.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    backgroundColor: C.primaryFaint,
  },
  uploadText: { color: C.primary, fontSize: 12, fontWeight: "800" },

  saveBtn: {
    marginTop: 8,
    height: 50,
    borderRadius: workerRadius.lg,
    backgroundColor: C.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  saveText: { color: "#FFFFFF", fontWeight: "800", fontSize: 14 },
});
