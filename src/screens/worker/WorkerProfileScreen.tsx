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

import { useMarketplace } from "../../contexts/MarketplaceContext";
import { useLocale } from "../../contexts/LocaleContext";
import { useUser } from "../../contexts/UserContext";
import { partnerNotificationRoleLabel } from "../../lib/castingPartnerLabel";
import {
  workerColors as C,
  workerRadius,
  workerShadowSoft,
} from "../../theme/workerTheme";

export default function WorkerProfileScreen() {
  const insets = useSafeAreaInsets();
  const { t, locale } = useLocale();
  const { user, logout } = useUser();
  const { jobs } = useMarketplace();

  const workerId = user?.authUid?.trim() ?? "";

  const assignedOrDone = useMemo(
    () =>
      jobs.filter(
        (j) =>
          !!workerId &&
          j.assignedWorkerId === workerId &&
          (j.status === "assigned" || j.status === "completed"),
      ),
    [jobs, workerId],
  );

  const completedCount = useMemo(
    () => assignedOrDone.filter((j) => j.status === "completed").length,
    [assignedOrDone],
  );

  const completionRate = useMemo(() => {
    if (assignedOrDone.length === 0) return 0;
    return Math.round((100 * completedCount) / assignedOrDone.length);
  }, [assignedOrDone.length, completedCount]);

  const partnerRoleLabel = useMemo(
    () => partnerNotificationRoleLabel(locale, user?.partnerRegistrationKind),
    [locale, user?.partnerRegistrationKind],
  );

  const displayName = useMemo(() => {
    const raw = user?.displayName?.trim() || user?.phoneNumber?.trim() || "";
    return raw || t("worker.profile.partnerFallback");
  }, [user?.displayName, user?.phoneNumber, t]);

  const confirmLogout = () => {
    Alert.alert(t("worker.profile.logoutTitle"), t("worker.profile.logoutBody"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("worker.profile.logout"),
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
        colors={[C.primaryDeep, C.primary, C.primaryLight]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.hero, { paddingTop: insets.top + 18 }]}
      >
        <View style={styles.heroBlob} />
        <Text style={styles.heroTitle}>{t("worker.profile.title")}</Text>
      </LinearGradient>

      <ScrollView
        style={styles.content}
        contentContainerStyle={[styles.contentInner, { paddingBottom: insets.bottom + 96 }]}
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
                  <Text style={styles.verifyText}>{t("worker.profile.verified")}</Text>
                </View>
              </View>
              <Text style={styles.profilePhone}>
                {user?.phoneNumber ? `+84 · ${user.phoneNumber}` : t("worker.profile.partnerFallback")}
              </Text>
            </View>
          </View>

          <View style={styles.profileStatsRow}>
            <View style={styles.profileStat}>
              <Text style={styles.profileStatValue}>{completedCount}</Text>
              <Text style={styles.profileStatLabel}>{t("worker.profile.statCompleted")}</Text>
            </View>
            <View style={styles.profileStatDivider} />
            <View style={styles.profileStat}>
              <Text style={styles.profileStatValue}>{completionRate}%</Text>
              <Text style={styles.profileStatLabel}>{t("worker.profile.statCompletionRate")}</Text>
            </View>
            <View style={styles.profileStatDivider} />
            <View style={[styles.profileStat, styles.profileStatRole]}>
              <Text style={styles.profileStatRoleValue} numberOfLines={2}>
                {partnerRoleLabel}
              </Text>
              <Text style={styles.profileStatLabel}>{t("worker.profile.statTier")}</Text>
            </View>
          </View>
        </View>

        <Pressable style={styles.logoutBtn} onPress={confirmLogout}>
          <Ionicons name="log-out-outline" size={17} color={C.danger} />
          <Text style={styles.logoutText}>{t("worker.profile.logout")}</Text>
        </Pressable>

        <Text style={styles.versionText}>{t("worker.profile.versionText")}</Text>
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

  profileStatsRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.surfaceAlt,
    borderRadius: 14,
    padding: 12,
  },
  profileStat: { flex: 1, alignItems: "center", gap: 4, justifyContent: "flex-start" },
  profileStatRole: { paddingHorizontal: 2 },
  profileStatValue: { color: C.text, fontSize: 15, fontWeight: "900" },
  profileStatRoleValue: {
    color: C.primary,
    fontSize: 13,
    fontWeight: "800",
    textAlign: "center",
    lineHeight: 17,
    minHeight: 34,
    width: "100%",
  },
  profileStatLabel: { color: C.textMuted, fontSize: 10, fontWeight: "700", textAlign: "center" },
  profileStatDivider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: "stretch",
    backgroundColor: C.border,
  },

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
