import React, { useMemo } from "react";
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";

import { useAppMode } from "../../contexts/AppModeContext";
import { useUser } from "../../contexts/UserContext";
import {
  workerColors as C,
  workerRadius,
  workerShadowSoft,
} from "../../theme/workerTheme";
import type { WorkerStackNavigationProp, WorkerStackParamList } from "../../navigation/workerStackTypes";

type MenuItem = {
  label: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
  tint: string;
  soft: string;
  route: keyof WorkerStackParamList;
};

const workMenu: MenuItem[] = [
  { label: "Hồ sơ công việc", icon: "card-account-details-outline", tint: "#0D9488", soft: "#CCFBF1", route: "WorkerJobProfile" },
  { label: "Lịch làm việc", icon: "calendar-clock", tint: "#6366F1", soft: "#E0E7FF", route: "WorkerSchedule" },
  { label: "Dịch vụ đảm nhận", icon: "toolbox-outline", tint: "#0891B2", soft: "#CFFAFE", route: "WorkerServices" },
  { label: "Khu vực làm việc", icon: "map-marker-radius-outline", tint: "#EA580C", soft: "#FFEDD5", route: "WorkerServiceArea" },
];

const supportMenu: MenuItem[] = [
  { label: "Trung tâm đào tạo", icon: "school-outline", tint: "#0EA5E9", soft: "#E0F2FE", route: "WorkerTraining" },
  { label: "Hỗ trợ Partner", icon: "headset", tint: "#8B5CF6", soft: "#EDE9FE", route: "WorkerSupport" },
  { label: "Chính sách & Điều khoản", icon: "file-document-outline", tint: "#64748B", soft: "#E2E8F0", route: "WorkerPolicy" },
  { label: "Cài đặt", icon: "cog-outline", tint: "#334155", soft: "#E2E8F0", route: "WorkerSettings" },
];

function MenuGroupCard({
  items,
  onItemPress,
}: {
  items: MenuItem[];
  onItemPress: (item: MenuItem) => void;
}) {
  return (
    <View style={[styles.groupCard, workerShadowSoft]}>
      {items.map((item, idx) => (
        <Pressable
          key={item.label}
          style={({ pressed }) => [
            styles.groupItem,
            idx < items.length - 1 && styles.groupItemDivider,
            pressed && styles.groupItemPressed,
          ]}
          onPress={() => onItemPress(item)}
        >
          <View style={[styles.groupItemIcon, { backgroundColor: item.soft }]}>
            <MaterialCommunityIcons name={item.icon} size={19} color={item.tint} />
          </View>
          <Text style={styles.groupItemLabel}>{item.label}</Text>
          <Ionicons name="chevron-forward" size={16} color={C.textSubtle} />
        </Pressable>
      ))}
    </View>
  );
}

export default function WorkerProfileScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<WorkerStackNavigationProp<"WorkerTabsRoot">>();
  const { user, logout } = useUser();
  const { setMode } = useAppMode();

  const displayName = useMemo(() => {
    const raw = user?.displayName?.trim() || user?.phoneNumber?.trim() || "";
    return raw || "Partner CastNow";
  }, [user?.displayName, user?.phoneNumber]);

  const backToCustomer = () => {
    void setMode("customer");
  };

  const openMenu = (item: MenuItem) => {
    navigation.navigate(item.route as never);
  };

  const confirmLogout = () => {
    Alert.alert("Đăng xuất", "Bạn có chắc muốn đăng xuất khỏi CastNow Partner?", [
      { text: "Hủy", style: "cancel" },
      {
        text: "Đăng xuất",
        style: "destructive",
        onPress: () => {
          void logout();
        },
      },
    ]);
  };

  return (
    <View style={styles.safe}>
      <LinearGradient
        colors={[C.primaryDeep, C.primary, "#14B8A6"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.hero, { paddingTop: insets.top + 18 }]}
      >
        <View style={styles.heroBlob} />
        <Text style={styles.heroTitle}>Hồ sơ Partner</Text>
      </LinearGradient>

      <ScrollView
        style={styles.content}
        contentContainerStyle={[styles.contentInner, { paddingBottom: insets.bottom + 120 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.profileCard, workerShadowSoft]}>
          <View style={styles.profileTopRow}>
            <View style={styles.profileAvatarRing}>
              <View style={styles.profileAvatar}>
                {user?.avatarUri ? (
                  <Image source={{ uri: user.avatarUri }} style={styles.profileAvatarImg} />
                ) : (
                  <MaterialCommunityIcons name="account" size={36} color="#CBD5E1" />
                )}
              </View>
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.profileNameRow}>
                <Text style={styles.profileName} numberOfLines={1}>
                  {displayName}
                </Text>
                <View style={styles.verifyBadge}>
                  <Ionicons name="checkmark-circle" size={13} color={C.primary} />
                  <Text style={styles.verifyText}>Đã xác thực</Text>
                </View>
              </View>
              <Text style={styles.profilePhone}>
                {user?.phoneNumber ? `+84 · ${user.phoneNumber}` : "Partner CastNow"}
              </Text>

              <View style={styles.ratingRow}>
                {Array.from({ length: 5 }).map((_, i) => (
                  <Ionicons
                    key={i}
                    name={i < 4 ? "star" : "star-half"}
                    size={13}
                    color="#0891B2"
                  />
                ))}
                <Text style={styles.ratingText}>4.8 · 328 đánh giá</Text>
              </View>
            </View>
          </View>

          <View style={styles.profileStatsRow}>
            <View style={styles.profileStat}>
              <Text style={styles.profileStatValue}>562</Text>
              <Text style={styles.profileStatLabel}>Đơn hoàn thành</Text>
            </View>
            <View style={styles.profileStatDivider} />
            <View style={styles.profileStat}>
              <Text style={styles.profileStatValue}>96%</Text>
              <Text style={styles.profileStatLabel}>Tỷ lệ hoàn thành</Text>
            </View>
            <View style={styles.profileStatDivider} />
            <View style={styles.profileStat}>
              <Text style={[styles.profileStatValue, { color: C.primary }]}>Gold</Text>
              <Text style={styles.profileStatLabel}>Hạng Partner</Text>
            </View>
          </View>
        </View>

        {/* Switch back to customer app - prominent banner */}
        <Pressable style={styles.switchBanner} onPress={backToCustomer}>
          <LinearGradient
            colors={["#0891B2", "#6366F1", "#A5B4FC"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.switchBannerInner}
          >
            <View style={styles.switchBannerIcon}>
              <MaterialCommunityIcons name="account-switch" size={22} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.switchBannerTitle}>Chuyển về App Khách</Text>
              <Text style={styles.switchBannerSub}>
                Đặt casting, nhắn tin với người đăng tuyển, tích điểm cPoints
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
          </LinearGradient>
        </Pressable>

        <Text style={styles.sectionHeading}>Công việc</Text>
        <MenuGroupCard items={workMenu} onItemPress={openMenu} />

        <Text style={styles.sectionHeading}>Hỗ trợ & Cài đặt</Text>
        <MenuGroupCard items={supportMenu} onItemPress={openMenu} />

        <Pressable style={styles.logoutBtn} onPress={confirmLogout}>
          <Ionicons name="log-out-outline" size={17} color={C.danger} />
          <Text style={styles.logoutText}>Đăng xuất</Text>
        </Pressable>

        <Text style={styles.versionText}>CastNow Partner · v1.0.0</Text>
        <View style={{ height: 12 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },

  hero: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    overflow: "hidden",
    position: "relative",
  },
  heroBlob: {
    position: "absolute",
    top: -30,
    right: -30,
    width: 160,
    height: 160,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  heroTitle: { color: "#FFFFFF", fontSize: 22, fontWeight: "800" },

  content: { flex: 1 },
  contentInner: { paddingHorizontal: 16, paddingTop: 16, flexGrow: 1 },

  profileCard: {
    marginTop: 0,
    backgroundColor: C.surface,
    borderRadius: workerRadius.xl,
    padding: 16,
    gap: 14,
  },
  profileTopRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  profileAvatarRing: {
    padding: 3,
    borderRadius: 999,
    backgroundColor: C.primarySoft,
  },
  profileAvatar: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: "#FFFFFF",
    overflow: "hidden",
  },
  profileAvatarImg: { width: 70, height: 70, borderRadius: 35 },
  profileNameRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  profileName: { fontSize: 17, fontWeight: "800", color: C.text, flexShrink: 1 },
  verifyBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: C.primaryFaint,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  verifyText: { color: C.primary, fontSize: 10, fontWeight: "800" },
  profilePhone: { color: C.textMuted, fontSize: 12, marginTop: 3, fontWeight: "600" },
  ratingRow: {
    marginTop: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  ratingText: { marginLeft: 6, color: C.text, fontSize: 12, fontWeight: "700" },

  profileStatsRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.surfaceAlt,
    borderRadius: 14,
    padding: 12,
  },
  profileStat: { flex: 1, alignItems: "center", gap: 3 },
  profileStatValue: { color: C.text, fontSize: 15, fontWeight: "900" },
  profileStatLabel: { color: C.textMuted, fontSize: 10, fontWeight: "700", textAlign: "center" },
  profileStatDivider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: "stretch",
    backgroundColor: C.border,
  },

  switchBanner: {
    marginTop: 16,
    borderRadius: workerRadius.lg,
    overflow: "hidden",
  },
  switchBannerInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  switchBannerIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.24)",
    alignItems: "center",
    justifyContent: "center",
  },
  switchBannerTitle: { color: "#FFFFFF", fontSize: 15, fontWeight: "800" },
  switchBannerSub: { color: "rgba(255,255,255,0.92)", fontSize: 11, marginTop: 3, lineHeight: 15 },

  sectionHeading: {
    marginTop: 22,
    marginBottom: 10,
    marginLeft: 4,
    color: C.text,
    fontSize: 13,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  groupCard: {
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    overflow: "hidden",
  },
  groupItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
  },
  groupItemDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.divider,
  },
  groupItemPressed: { backgroundColor: C.surfaceAlt },
  groupItemIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  groupItemLabel: { flex: 1, color: C.text, fontSize: 14, fontWeight: "600" },

  logoutBtn: {
    marginTop: 24,
    backgroundColor: "#FFF1F2",
    borderRadius: workerRadius.lg,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#FECDD3",
  },
  logoutText: { color: C.danger, fontWeight: "800", fontSize: 14 },

  versionText: {
    marginTop: 16,
    textAlign: "center",
    color: C.textSubtle,
    fontSize: 11,
    fontWeight: "600",
  },
});
