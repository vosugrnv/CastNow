import React, { useState } from "react";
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
import {
  workerColors as C,
  workerRadius,
  workerShadowSoft,
} from "../../theme/workerTheme";

type Toggle = {
  id: string;
  label: string;
  description?: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
  initial: boolean;
};

const notifToggles: Toggle[] = [
  {
    id: "n_new_job",
    label: "Việc mới gần bạn",
    description: "Thông báo ngay khi có khách đăng việc trong khu vực.",
    icon: "bell-ring-outline",
    initial: true,
  },
  {
    id: "n_chat",
    label: "Tin nhắn từ khách",
    description: "Push khi khách nhắn tin trong cuộc trò chuyện.",
    icon: "chat-outline",
    initial: true,
  },
  {
    id: "n_payment",
    label: "Giao dịch ví Partner",
    description: "Thông báo khi có tiền vào/ra ví.",
    icon: "wallet-outline",
    initial: true,
  },
  {
    id: "n_promo",
    label: "Khuyến mãi & sự kiện",
    description: "Thưởng tuần lễ vàng, đào tạo có thưởng.",
    icon: "tag-outline",
    initial: false,
  },
];

const privacyToggles: Toggle[] = [
  {
    id: "p_share_location",
    label: "Chia sẻ vị trí thời gian thực",
    description: "Giúp khách thấy bạn đang gần để chốt việc nhanh.",
    icon: "map-marker-outline",
    initial: true,
  },
  {
    id: "p_show_phone",
    label: "Hiển thị số điện thoại với khách",
    description: "Sau khi đơn được chốt, khách có thể gọi trực tiếp.",
    icon: "phone-outline",
    initial: true,
  },
];

type ActionItem = {
  id: string;
  label: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
  tint: string;
  destructive?: boolean;
  action: () => void;
};

export default function WorkerSettingsScreen() {
  const insets = useSafeAreaInsets();

  const [notifs, setNotifs] = useState<Record<string, boolean>>(
    Object.fromEntries(notifToggles.map((t) => [t.id, t.initial])),
  );
  const [privacy, setPrivacy] = useState<Record<string, boolean>>(
    Object.fromEntries(privacyToggles.map((t) => [t.id, t.initial])),
  );
  const [language, setLanguage] = useState<"vi" | "en">("vi");

  const setToggle = (
    src: Record<string, boolean>,
    setter: React.Dispatch<React.SetStateAction<Record<string, boolean>>>,
    id: string,
  ) => {
    setter({ ...src, [id]: !src[id] });
  };

  const accountActions: ActionItem[] = [
    {
      id: "a_password",
      label: "Đổi mật khẩu",
      icon: "key-variant",
      tint: "#0D9488",
      action: () => Alert.alert("Mật khẩu", "Tính năng đổi mật khẩu sẽ mở email reset link."),
    },
    {
      id: "a_pin",
      label: "Mã PIN bảo mật ví",
      icon: "shield-key-outline",
      tint: "#6366F1",
      action: () => Alert.alert("PIN", "Bảo vệ ví Partner bằng mã PIN 6 số."),
    },
    {
      id: "a_export",
      label: "Tải về dữ liệu cá nhân",
      icon: "download-outline",
      tint: "#0EA5E9",
      action: () => Alert.alert("Dữ liệu", "Yêu cầu xuất dữ liệu sẽ gửi qua email trong 24 giờ."),
    },
    {
      id: "a_delete",
      label: "Yêu cầu xoá tài khoản",
      icon: "trash-can-outline",
      tint: "#DC2626",
      destructive: true,
      action: () =>
        Alert.alert("Xoá tài khoản", "Yêu cầu sẽ được duyệt trong 7 ngày sau khi đối soát.", [
          { text: "Huỷ", style: "cancel" },
          { text: "Tiếp tục", style: "destructive" },
        ]),
    },
  ];

  return (
    <View style={styles.safe}>
      <WorkerScreenHeader
        title="Cài đặt Partner"
        subtitle="Quản lý thông báo, quyền riêng tư và ngôn ngữ."
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.sectionTitle}>Thông báo</Text>
        <View style={[styles.card, workerShadowSoft]}>
          {notifToggles.map((t, idx) => (
            <View
              key={t.id}
              style={[styles.row, idx < notifToggles.length - 1 && styles.rowDivider]}
            >
              <View style={styles.rowIcon}>
                <MaterialCommunityIcons name={t.icon} size={18} color={C.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowLabel}>{t.label}</Text>
                {t.description ? <Text style={styles.rowDesc}>{t.description}</Text> : null}
              </View>
              <Switch
                value={notifs[t.id]}
                onValueChange={() => setToggle(notifs, setNotifs, t.id)}
                trackColor={{ true: C.primarySoft, false: "#E2E8F0" }}
                thumbColor={notifs[t.id] ? C.primary : "#FFFFFF"}
              />
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Quyền riêng tư</Text>
        <View style={[styles.card, workerShadowSoft]}>
          {privacyToggles.map((t, idx) => (
            <View
              key={t.id}
              style={[styles.row, idx < privacyToggles.length - 1 && styles.rowDivider]}
            >
              <View style={styles.rowIcon}>
                <MaterialCommunityIcons name={t.icon} size={18} color={C.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowLabel}>{t.label}</Text>
                {t.description ? <Text style={styles.rowDesc}>{t.description}</Text> : null}
              </View>
              <Switch
                value={privacy[t.id]}
                onValueChange={() => setToggle(privacy, setPrivacy, t.id)}
                trackColor={{ true: C.primarySoft, false: "#E2E8F0" }}
                thumbColor={privacy[t.id] ? C.primary : "#FFFFFF"}
              />
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Ngôn ngữ</Text>
        <View style={styles.langRow}>
          {[
            { id: "vi" as const, label: "Tiếng Việt" },
            { id: "en" as const, label: "English" },
          ].map((l) => {
            const active = l.id === language;
            return (
              <Pressable
                key={l.id}
                style={[styles.langBtn, active && styles.langBtnActive]}
                onPress={() => setLanguage(l.id)}
              >
                <Text style={[styles.langText, active && styles.langTextActive]}>
                  {l.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.sectionTitle}>Tài khoản</Text>
        <View style={[styles.card, workerShadowSoft]}>
          {accountActions.map((a, idx) => (
            <Pressable
              key={a.id}
              style={[styles.row, idx < accountActions.length - 1 && styles.rowDivider]}
              onPress={a.action}
            >
              <View
                style={[
                  styles.rowIcon,
                  { backgroundColor: a.destructive ? "#FEE2E2" : C.primaryFaint },
                ]}
              >
                <MaterialCommunityIcons
                  name={a.icon}
                  size={18}
                  color={a.destructive ? "#DC2626" : a.tint}
                />
              </View>
              <Text style={[styles.rowLabel, a.destructive && { color: "#DC2626" }]}>
                {a.label}
              </Text>
              <Ionicons name="chevron-forward" size={16} color={C.textSubtle} />
            </Pressable>
          ))}
        </View>

        <Text style={styles.versionFooter}>CastNow Partner · v1.0.0</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 16, paddingTop: 16, gap: 12 },
  sectionTitle: {
    marginTop: 6,
    color: C.text,
    fontSize: 13,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  card: {
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  rowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.divider,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: C.primaryFaint,
    alignItems: "center",
    justifyContent: "center",
  },
  rowLabel: { flex: 1, color: C.text, fontSize: 13, fontWeight: "800" },
  rowDesc: { color: C.textMuted, fontSize: 11, fontWeight: "500", marginTop: 2 },

  langRow: { flexDirection: "row", gap: 10 },
  langBtn: {
    flex: 1,
    paddingVertical: 14,
    alignItems: "center",
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
  },
  langBtnActive: { backgroundColor: C.primary, borderColor: C.primary },
  langText: { color: C.textMuted, fontSize: 13, fontWeight: "800" },
  langTextActive: { color: "#FFFFFF" },

  versionFooter: {
    marginTop: 10,
    textAlign: "center",
    color: C.textSubtle,
    fontSize: 11,
    fontWeight: "600",
  },
});
