import React, { useCallback, useMemo, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useNavigation } from "@react-navigation/native";

import { useLocale } from "../../contexts/LocaleContext";
import { localizeJobAddressLabel, localizeJobServiceTitle } from "../../lib/localizeJobContent";
import { useUser } from "../../contexts/UserContext";
import { useMarketplace } from "../../contexts/MarketplaceContext";
import { useCustomerIdsBlockingWorker } from "../../hooks/useCustomerIdsBlockingWorker";
import { useWorkerCastingPrefs } from "../../hooks/useWorkerCastingPrefs";
import { useWorkerCastingOnline } from "../../hooks/useWorkerCastingOnline";
import { filterOpenCastingJobsForWorker } from "../../lib/workerPartnerPrefs";
import {
  formatVnd,
  workerColors as C,
  workerRadius,
  workerShadow,
  workerShadowSoft,
} from "../../theme/workerTheme";
import { aggregateWorkerHomeIncome } from "../../lib/workerWalletIncomeStats";
import { getCustomerWalletSummary, listCustomerWalletTransactions } from "../../lib/supabaseService";
import { isSupabaseConfigured } from "../../lib/supabase";
import WorkerModeSwitchButton from "../../components/WorkerModeSwitchButton";
import type { WorkerStackNavigationProp } from "../../navigation/workerStackTypes";

type QuickAction = {
  id: string;
  label: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
  tint: string;
  soft: string;
  route: keyof import("../../navigation/workerStackTypes").WorkerStackParamList;
};

export default function WorkerHomeScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<WorkerStackNavigationProp<"WorkerOrders">>();
  const { t, locale } = useLocale();
  const { user } = useUser();
  const { jobs } = useMarketplace();
  const blockedCustomerIds = useCustomerIdsBlockingWorker(user?.authUid);
  const castingPrefs = useWorkerCastingPrefs();
  const { online, setOnline } = useWorkerCastingOnline();

  const quickActions = useMemo<QuickAction[]>(
    () => [
      { id: "schedule", label: t("worker.home.quickSchedule"), icon: "calendar-clock", tint: "#0D9488", soft: "#CCFBF1", route: "WorkerSchedule" },
      { id: "support", label: t("worker.home.quickSupport"), icon: "headset", tint: "#6366F1", soft: "#E0E7FF", route: "WorkerSupport" },
      { id: "ranking", label: t("worker.home.quickLeaderboard"), icon: "trophy-outline", tint: "#DC2626", soft: "#FEE2E2", route: "WorkerLeaderboard" },
    ],
    [t],
  );

  const news = useMemo(
    () => [
      {
        id: "n1",
        badge: t("worker.home.newsBadge1"),
        title: t("worker.home.newsTitle1"),
        time: t("worker.home.newsTime1"),
        image:
          "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?q=80&w=600&auto=format&fit=crop",
      },
      {
        id: "n2",
        badge: t("worker.home.newsBadge2"),
        title: t("worker.home.newsTitle2"),
        time: t("worker.home.newsTime2"),
        image:
          "https://images.unsplash.com/photo-1521737604893-d14cc237f11d?q=80&w=600&auto=format&fit=crop",
      },
    ],
    [t],
  );

  const displayName = useMemo(() => {
    const raw = user?.displayName?.trim() || user?.phoneNumber?.trim() || "";
    return raw || t("worker.home.partnerFallback");
  }, [user?.displayName, user?.phoneNumber, t]);

  const workerCity = user?.workingCity?.trim() || user?.selectedCity?.trim() || "Hà Nội";

  const openJobs = useMemo(() => {
    const filtered = filterOpenCastingJobsForWorker(jobs, {
      blockedCustomerIds,
      workerCity,
      online,
      savedWeeklySchedule: castingPrefs.weeklySchedule,
      savedServiceArea: castingPrefs.serviceArea,
    });
    return filtered
      .filter(
        (job) =>
          job.paymentStatus === "escrow_held" ||
          job.paymentStatus === "none" ||
          job.paymentStatus == null,
      )
      .slice(0, 4);
  }, [
    jobs,
    blockedCustomerIds,
    workerCity,
    online,
    castingPrefs.weeklySchedule,
    castingPrefs.serviceArea,
  ]);

  const workerId = user?.authUid ?? "";

  const [incomeStats, setIncomeStats] = useState(() => aggregateWorkerHomeIncome([]));
  const [walletAvailable, setWalletAvailable] = useState(0);
  const [walletLoading, setWalletLoading] = useState(false);

  const loadWalletIncome = useCallback(async () => {
    const uid = user?.authUid?.trim();
    if (!uid || !isSupabaseConfigured) {
      setIncomeStats(aggregateWorkerHomeIncome([]));
      setWalletAvailable(0);
      setWalletLoading(false);
      return;
    }
    setWalletLoading(true);
    try {
      const [summary, txs] = await Promise.all([
        getCustomerWalletSummary(uid),
        listCustomerWalletTransactions(uid, 200),
      ]);
      setWalletAvailable(summary.availableBalance);
      setIncomeStats(aggregateWorkerHomeIncome(txs));
    } catch {
      setIncomeStats(aggregateWorkerHomeIncome([]));
      setWalletAvailable(0);
    } finally {
      setWalletLoading(false);
    }
  }, [user?.authUid]);

  useFocusEffect(
    useCallback(() => {
      void loadWalletIncome();
    }, [loadWalletIncome]),
  );

  const maxChart = Math.max(1, ...incomeStats.chart7d.map((p) => p.value));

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

  const completionRate = useMemo(() => {
    if (assignedOrDone.length === 0) return 0;
    const done = assignedOrDone.filter((j) => j.status === "completed").length;
    return Math.round((100 * done) / assignedOrDone.length);
  }, [assignedOrDone]);

  const growthPct = incomeStats.growthVsYesterdayPct;

  return (
    <View style={styles.safe}>
      <LinearGradient
        colors={[C.primaryDeep, C.primary, C.primaryLight]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.heroWrap, { paddingTop: insets.top + 14 }]}
      >
        <View style={styles.heroBlob1} />
        <View style={styles.heroBlob2} />

        <View style={styles.heroTopRow}>
          <View style={styles.heroAvatarRow}>
            <View style={styles.heroAvatarRing}>
              {user?.avatarUri ? (
                <Image source={{ uri: user.avatarUri }} style={styles.heroAvatarImg} />
              ) : (
                <MaterialCommunityIcons name="account" size={28} color="#CBD5E1" />
              )}
            </View>
            <View style={styles.heroTextCol}>
              <Text style={styles.heroHello}>{t("worker.home.greeting")}</Text>
              <Text style={styles.heroName} numberOfLines={1}>
                {displayName}
              </Text>
            </View>
          </View>

          <View style={styles.heroActions}>
            <WorkerModeSwitchButton variant="pill" />
          </View>
        </View>

        <View style={styles.statusRow}>
          <View style={styles.statusTextCol}>
            <Text style={styles.statusLabel}>{t("worker.home.jobStatusLabel")}</Text>
            <Text style={styles.statusValue}>
              {online ? t("worker.home.online") : t("worker.home.offline")}
            </Text>
            <Text style={styles.statusCity}>
              <Ionicons name="location-outline" size={12} color="rgba(255,255,255,0.88)" />{" "}
              {t("worker.home.workingArea", { city: workerCity })}
            </Text>
          </View>

          <Switch
            value={online}
            onValueChange={setOnline}
            trackColor={{ true: "#FDE68A", false: "rgba(255,255,255,0.32)" }}
            thumbColor={online ? C.primary : "#F8FAFC"}
            ios_backgroundColor="rgba(255,255,255,0.32)"
          />
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.content}
        contentContainerStyle={[styles.contentInner, { paddingBottom: insets.bottom + 120 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Earnings summary card (overlap hero) — số liệu từ ví CastNow (booking_income = 80% đã về ví) */}
        <Pressable
          style={[styles.summaryCard, workerShadow]}
          onPress={() => navigation.navigate("WorkerWallet" as never)}
          accessibilityRole="button"
          accessibilityLabel={t("worker.home.openWalletA11y")}
        >
          {walletLoading ? (
            <Text style={styles.summaryLoading}>{t("worker.home.statsLoading")}</Text>
          ) : null}
          <View style={styles.summaryTopRow}>
            <View>
              <Text style={styles.summaryLabel}>{t("worker.home.revenueToday")}</Text>
              <Text style={styles.summaryValue}>{formatVnd(incomeStats.today)}</Text>
            </View>
            <View
              style={[
                styles.rateBadge,
                growthPct < 0 ? styles.rateBadgeDown : null,
              ]}
            >
              <Ionicons
                name={growthPct < 0 ? "trending-down" : "trending-up"}
                size={14}
                color={growthPct < 0 ? "#B91C1C" : C.success}
              />
              <Text style={[styles.rateBadgeText, growthPct < 0 ? styles.rateBadgeTextDown : null]}>
                {growthPct >= 0 ? "+" : ""}
                {growthPct}%
              </Text>
            </View>
          </View>
          <Text style={styles.summaryWalletLine}>
            {t("worker.home.walletBalanceLine", { amount: formatVnd(walletAvailable) })}
          </Text>
          <Text style={styles.summaryNetHint}>{t("worker.home.revenueNetHint")}</Text>

          <View style={styles.summaryRow}>
            <View style={styles.summaryCell}>
              <Text style={styles.summaryCellLabel}>{t("worker.home.week")}</Text>
              <Text style={styles.summaryCellValue}>{formatVnd(incomeStats.weekSum)}</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryCell}>
              <Text style={styles.summaryCellLabel}>{t("worker.home.month")}</Text>
              <Text style={styles.summaryCellValue}>{formatVnd(incomeStats.monthSum)}</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryCell}>
              <Text style={styles.summaryCellLabel}>{t("worker.home.completion")}</Text>
              <Text style={[styles.summaryCellValue, { color: C.primary }]}>{completionRate}%</Text>
            </View>
          </View>
        </Pressable>

        {/* Quick actions */}
        <View style={styles.quickActionsRow}>
          {quickActions.map((item) => (
            <Pressable
              key={item.id}
              style={styles.quickAction}
              onPress={() => navigation.navigate(item.route as never)}
            >
              <View style={[styles.quickIconWrap, { backgroundColor: item.soft }]}>
                <MaterialCommunityIcons name={item.icon} size={22} color={item.tint} />
              </View>
              <Text style={styles.quickLabel} numberOfLines={2}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Revenue chart */}
        <View style={[styles.chartCard, workerShadowSoft]}>
          <View style={styles.chartHeader}>
            <View>
              <Text style={styles.chartTitle}>{t("worker.home.chartTitle")}</Text>
              <Text style={styles.chartSubtitle}>{t("worker.home.chartSubtitle")}</Text>
            </View>
            <Pressable style={styles.chartFilterBtn}>
              <Text style={styles.chartFilterText}>{t("worker.home.chartFilter")}</Text>
              <Ionicons name="chevron-down" size={14} color={C.primary} />
            </Pressable>
          </View>
          <View style={styles.chartWrap}>
            {incomeStats.chart7d.map((item, idx) => {
              const heightPct = Math.max(8, (item.value / maxChart) * 100);
              const isPeak = item.value > 0 && item.value === Math.max(...incomeStats.chart7d.map((p) => p.value));
              return (
                <View key={`${item.dateKey}-${idx}`} style={styles.barItem}>
                  <View style={styles.barTrack}>
                    <LinearGradient
                      colors={isPeak ? [C.primary, C.primaryLight] : ["#CBD5E1", "#94A3B8"]}
                      start={{ x: 0, y: 1 }}
                      end={{ x: 0, y: 0 }}
                      style={[styles.barFill, { height: `${heightPct}%` }]}
                    />
                  </View>
                  <Text style={[styles.barLabel, isPeak && { color: C.primary }]}>{item.label}</Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* Nearby jobs */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{t("worker.home.nearbyJobs")}</Text>
          <Pressable>
            <Text style={styles.sectionLink}>{t("worker.common.seeAll")}</Text>
          </Pressable>
        </View>

        {openJobs.length === 0 ? (
          <View style={[styles.emptyCard, workerShadowSoft]}>
            <MaterialCommunityIcons name="clipboard-search-outline" size={36} color={C.textSubtle} />
            <Text style={styles.emptyTitle}>{t("worker.home.emptyJobsTitle")}</Text>
            <Text style={styles.emptySub}>{t("worker.home.emptyJobsSub")}</Text>
          </View>
        ) : (
          openJobs.map((job) => (
            <Pressable
            key={job.id}
            style={[styles.jobCard, workerShadowSoft]}
            onPress={() => navigation.navigate("WorkerOrders" as never)}
          >
              <View style={styles.jobRow}>
                <View style={styles.jobIconWrap}>
                  <MaterialCommunityIcons
                    name="briefcase-variant-outline"
                    size={22}
                    color={C.primary}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.jobTitle} numberOfLines={1}>
                    {job.serviceTitle}
                  </Text>
                  <View style={styles.jobMetaRow}>
                    <Ionicons name="location-outline" size={12} color={C.textMuted} />
                    <Text style={styles.jobMetaText} numberOfLines={1}>
                      {localizeJobAddressLabel(job, locale) || job.city}
                    </Text>
                  </View>
                  <View style={styles.jobMetaRow}>
                    <Ionicons name="time-outline" size={12} color={C.textMuted} />
                    <Text style={styles.jobMetaText}>{job.schedule}</Text>
                  </View>
                </View>
                <View style={styles.jobBadge}>
                  <Text style={styles.jobBadgeText}>{t("worker.home.jobBadgeNew")}</Text>
                </View>
              </View>
              <View style={styles.jobBottom}>
                <Text style={styles.jobCustomer}>{job.customerName}</Text>
                <Pressable style={styles.jobApplyBtn}>
                  <Text style={styles.jobApplyText}>{t("worker.home.bidCta")}</Text>
                  <Ionicons name="arrow-forward" size={13} color="#FFFFFF" />
                </Pressable>
              </View>
            </Pressable>
          ))
        )}

        {/* News */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{t("worker.home.newsSection")}</Text>
          <Pressable>
            <Text style={styles.sectionLink}>{t("worker.home.seeMore")}</Text>
          </Pressable>
        </View>

        <View style={styles.newsCol}>
          {news.map((item) => (
            <Pressable key={item.id} style={[styles.newsCard, workerShadowSoft]}>
              <Image source={{ uri: item.image }} style={styles.newsImage} />
              <View style={styles.newsTextCol}>
                <View style={styles.newsBadge}>
                  <Text style={styles.newsBadgeText}>{item.badge}</Text>
                </View>
                <Text style={styles.newsTitle} numberOfLines={2}>
                  {item.title}
                </Text>
                <Text style={styles.newsTime}>{item.time}</Text>
              </View>
            </Pressable>
          ))}
        </View>

        <View style={{ height: 12 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },

  heroWrap: {
    paddingHorizontal: 18,
    paddingBottom: 22,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    overflow: "hidden",
    position: "relative",
  },
  heroBlob1: {
    position: "absolute",
    top: -30,
    right: -40,
    width: 180,
    height: 180,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  heroBlob2: {
    position: "absolute",
    bottom: -40,
    left: -30,
    width: 140,
    height: 140,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  heroAvatarRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  heroAvatarRing: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.45)",
    overflow: "hidden",
  },
  heroAvatarImg: { width: 50, height: 50, borderRadius: 25 },
  heroTextCol: { flex: 1 },
  heroHello: {
    color: "rgba(255,255,255,0.85)",
    fontSize: 12,
    fontWeight: "600",
  },
  heroName: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  heroActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  statusRow: {
    marginTop: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(255,255,255,0.14)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.22)",
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  statusTextCol: { flex: 1, gap: 2 },
  statusLabel: {
    fontSize: 11,
    color: "rgba(255,255,255,0.8)",
    fontWeight: "700",
    letterSpacing: 0.2,
    textTransform: "uppercase",
  },
  statusValue: { color: "#FFFFFF", fontSize: 15, fontWeight: "800" },
  statusCity: { color: "rgba(255,255,255,0.88)", fontSize: 11, fontWeight: "500" },

  content: { flex: 1 },
  contentInner: {
    paddingHorizontal: 16,
    paddingTop: 16,
    flexGrow: 1,
  },

  summaryCard: {
    marginTop: 0,
    backgroundColor: C.surface,
    borderRadius: workerRadius.xl,
    padding: 16,
    gap: 14,
  },
  summaryTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  summaryLabel: { color: C.textMuted, fontSize: 12, fontWeight: "600" },
  summaryValue: {
    marginTop: 4,
    color: C.text,
    fontSize: 26,
    fontWeight: "900",
    letterSpacing: -0.5,
  },
  rateBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: "#DCFCE7",
    borderRadius: 999,
  },
  rateBadgeText: { color: "#166534", fontWeight: "800", fontSize: 11 },
  rateBadgeDown: {
    backgroundColor: "#FEE2E2",
  },
  rateBadgeTextDown: {
    color: "#B91C1C",
  },
  summaryLoading: {
    fontSize: 12,
    color: C.textMuted,
  },
  summaryWalletLine: {
    fontSize: 13,
    fontWeight: "800",
    color: C.text,
  },
  summaryNetHint: {
    fontSize: 11,
    lineHeight: 15,
    color: C.textMuted,
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.surfaceAlt,
    borderRadius: 14,
    padding: 10,
  },
  summaryCell: {
    flex: 1,
    alignItems: "center",
    gap: 3,
  },
  summaryCellLabel: { fontSize: 11, fontWeight: "600", color: C.textMuted },
  summaryCellValue: { fontSize: 13, fontWeight: "800", color: C.text },
  summaryDivider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: "stretch",
    backgroundColor: C.border,
  },

  quickActionsRow: {
    marginTop: 16,
    flexDirection: "row",
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    paddingVertical: 14,
    paddingHorizontal: 8,
    gap: 4,
    ...workerShadowSoft,
  },
  quickAction: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-start",
    gap: 6,
  },
  quickIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  quickLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: C.text,
    textAlign: "center",
    paddingHorizontal: 2,
  },

  chartCard: {
    marginTop: 16,
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    padding: 16,
  },
  chartHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  chartTitle: { color: C.text, fontSize: 15, fontWeight: "800" },
  chartSubtitle: { color: C.textMuted, fontSize: 11, marginTop: 2, fontWeight: "500" },
  chartFilterBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.primarySoft,
    backgroundColor: C.primaryFaint,
  },
  chartFilterText: { color: C.primary, fontWeight: "800", fontSize: 11 },
  chartWrap: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    height: 170,
  },
  barItem: { alignItems: "center", gap: 6, flex: 1 },
  barTrack: {
    width: 18,
    height: 140,
    backgroundColor: C.surfaceAlt,
    borderRadius: 999,
    justifyContent: "flex-end",
    overflow: "hidden",
  },
  barFill: { width: "100%", borderRadius: 999, minHeight: 14 },
  barLabel: { fontSize: 10, fontWeight: "700", color: C.textMuted },

  sectionHeader: {
    marginTop: 22,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: { color: C.text, fontSize: 16, fontWeight: "800", letterSpacing: -0.2 },
  sectionLink: { color: C.primary, fontSize: 13, fontWeight: "800" },

  emptyCard: {
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    padding: 24,
    alignItems: "center",
    gap: 6,
  },
  emptyTitle: { marginTop: 6, color: C.text, fontSize: 14, fontWeight: "800" },
  emptySub: { color: C.textMuted, fontSize: 12, textAlign: "center" },

  jobCard: {
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    padding: 14,
    marginBottom: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
  },
  jobRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  jobIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: C.primaryFaint,
    alignItems: "center",
    justifyContent: "center",
  },
  jobTitle: { color: C.text, fontSize: 14, fontWeight: "800" },
  jobMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 3,
  },
  jobMetaText: { color: C.textMuted, fontSize: 11, flex: 1 },
  jobBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: C.accentSoft,
    borderRadius: 999,
  },
  jobBadgeText: { color: "#B45309", fontSize: 10, fontWeight: "800" },
  jobBottom: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.divider,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  jobCustomer: { color: C.text, fontSize: 13, fontWeight: "700" },
  jobApplyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: C.primary,
    borderRadius: 999,
  },
  jobApplyText: { color: "#FFFFFF", fontWeight: "800", fontSize: 12 },

  newsCol: { gap: 10 },
  newsCard: {
    flexDirection: "row",
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    overflow: "hidden",
  },
  newsImage: { width: 104, height: 104 },
  newsTextCol: { flex: 1, padding: 12, gap: 6, justifyContent: "center" },
  newsBadge: {
    alignSelf: "flex-start",
    backgroundColor: C.primaryFaint,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  newsBadgeText: { color: C.primary, fontSize: 10, fontWeight: "800" },
  newsTitle: { color: C.text, fontSize: 13, fontWeight: "800", lineHeight: 18 },
  newsTime: { color: C.textMuted, fontSize: 11, fontWeight: "500" },
});
