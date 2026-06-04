import React, { useMemo, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useLocale } from "../../contexts/LocaleContext";
import WorkerScreenHeader from "../../components/worker/WorkerScreenHeader";
import { useUser } from "../../contexts/UserContext";
import {
  formatVnd,
  workerColors as C,
  workerRadius,
  workerShadowSoft,
} from "../../theme/workerTheme";

type Period = "week" | "month" | "all";

type LeaderRow = {
  rank: number;
  name: string;
  city: string;
  avatar: string;
  rating: number;
  jobs: number;
  income: number;
  badge?: string;
};

const dataByPeriod: Record<Period, LeaderRow[]> = {
  week: [
    {
      rank: 1,
      name: "Anh Phúc",
      city: "TP.HCM",
      avatar: "https://images.unsplash.com/photo-1607746882042-944635dfe10e?q=80&w=200&auto=format&fit=crop",
      rating: 4.96,
      jobs: 41,
      income: 18_400_000,
      badge: "Diamond",
    },
    {
      rank: 2,
      name: "Chị Mai",
      city: "Hà Nội",
      avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=200&auto=format&fit=crop",
      rating: 4.94,
      jobs: 38,
      income: 17_200_000,
      badge: "Platinum",
    },
    {
      rank: 3,
      name: "Anh Tuấn",
      city: "Đà Nẵng",
      avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=200&auto=format&fit=crop",
      rating: 4.91,
      jobs: 35,
      income: 15_900_000,
      badge: "Platinum",
    },
    {
      rank: 4,
      name: "Chị Lan",
      city: "Hà Nội",
      avatar: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?q=80&w=200&auto=format&fit=crop",
      rating: 4.89,
      jobs: 32,
      income: 14_300_000,
    },
    {
      rank: 5,
      name: "Anh Hoàng",
      city: "TP.HCM",
      avatar: "https://images.unsplash.com/photo-1633332755192-727a05c4013d?q=80&w=200&auto=format&fit=crop",
      rating: 4.87,
      jobs: 30,
      income: 13_700_000,
    },
    {
      rank: 6,
      name: "Anh Bảo",
      city: "Bình Dương",
      avatar: "https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?q=80&w=200&auto=format&fit=crop",
      rating: 4.85,
      jobs: 28,
      income: 12_500_000,
    },
    {
      rank: 7,
      name: "Chị Hà",
      city: "Hà Nội",
      avatar: "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?q=80&w=200&auto=format&fit=crop",
      rating: 4.83,
      jobs: 26,
      income: 11_800_000,
    },
  ],
  month: [
    {
      rank: 1,
      name: "Chị Mai",
      city: "Hà Nội",
      avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=200&auto=format&fit=crop",
      rating: 4.95,
      jobs: 162,
      income: 71_200_000,
      badge: "Diamond",
    },
    {
      rank: 2,
      name: "Anh Phúc",
      city: "TP.HCM",
      avatar: "https://images.unsplash.com/photo-1607746882042-944635dfe10e?q=80&w=200&auto=format&fit=crop",
      rating: 4.94,
      jobs: 158,
      income: 68_500_000,
      badge: "Diamond",
    },
    {
      rank: 3,
      name: "Anh Tuấn",
      city: "Đà Nẵng",
      avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=200&auto=format&fit=crop",
      rating: 4.92,
      jobs: 142,
      income: 62_300_000,
      badge: "Platinum",
    },
    {
      rank: 4,
      name: "Chị Lan",
      city: "Hà Nội",
      avatar: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?q=80&w=200&auto=format&fit=crop",
      rating: 4.9,
      jobs: 130,
      income: 56_200_000,
    },
    {
      rank: 5,
      name: "Anh Hoàng",
      city: "TP.HCM",
      avatar: "https://images.unsplash.com/photo-1633332755192-727a05c4013d?q=80&w=200&auto=format&fit=crop",
      rating: 4.88,
      jobs: 124,
      income: 53_400_000,
    },
  ],
  all: [
    {
      rank: 1,
      name: "Anh Phúc",
      city: "TP.HCM",
      avatar: "https://images.unsplash.com/photo-1607746882042-944635dfe10e?q=80&w=200&auto=format&fit=crop",
      rating: 4.95,
      jobs: 1820,
      income: 832_000_000,
      badge: "Diamond",
    },
    {
      rank: 2,
      name: "Chị Mai",
      city: "Hà Nội",
      avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=200&auto=format&fit=crop",
      rating: 4.94,
      jobs: 1672,
      income: 768_500_000,
      badge: "Diamond",
    },
    {
      rank: 3,
      name: "Anh Tuấn",
      city: "Đà Nẵng",
      avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=200&auto=format&fit=crop",
      rating: 4.92,
      jobs: 1498,
      income: 689_300_000,
      badge: "Platinum",
    },
  ],
};

export default function WorkerLeaderboardScreen() {
  const insets = useSafeAreaInsets();
  const { t, locale } = useLocale();
  const { user } = useUser();
  const [period, setPeriod] = useState<Period>("week");

  const periodMeta: Record<Period, { label: string; sub: string }> = useMemo(
    () => ({
      week: {
        label: t("worker.leaderboard.periodWeek"),
        sub: locale === "en" ? "Last 7 days" : "07 ngày gần nhất",
      },
      month: {
        label: t("worker.leaderboard.periodMonth"),
        sub: locale === "en" ? "Last 30 days" : "30 ngày gần nhất",
      },
      all: {
        label: t("worker.leaderboard.periodAll"),
        sub: locale === "en" ? "All time" : "Toàn thời gian",
      },
    }),
    [t, locale],
  );

  const list = dataByPeriod[period];
  const top3 = list.slice(0, 3);
  const rest = list.slice(3);

  const myRank = useMemo(
    () => ({
      rank: 47,
      jobs: 18,
      rating: 4.82,
      income: 5_360_000,
    }),
    [],
  );

  return (
    <View style={styles.safe}>
      <WorkerScreenHeader
        title={t("worker.leaderboard.title")}
        subtitle={t("worker.leaderboard.subtitle")}
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.periodRow}>
          {(Object.keys(periodMeta) as Period[]).map((p) => {
            const active = p === period;
            return (
              <Pressable
                key={p}
                style={[styles.periodBtn, active && styles.periodBtnActive]}
                onPress={() => setPeriod(p)}
              >
                <Text style={[styles.periodText, active && styles.periodTextActive]}>
                  {periodMeta[p].label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.podiumRow}>
          {[top3[1], top3[0], top3[2]].map((row, idx) => {
            if (!row) return null;
            const isCenter = row.rank === 1;
            const heights = [120, 150, 100];
            return (
              <View key={row.rank} style={[styles.podiumCol]}>
                <View style={styles.podiumAvatarWrap}>
                  <Image source={{ uri: row.avatar }} style={styles.podiumAvatar} />
                  <View
                    style={[
                      styles.podiumRankBadge,
                      isCenter ? styles.podiumRankBadgeGold : styles.podiumRankBadgeSilver,
                    ]}
                  >
                    <Text style={styles.podiumRankText}>#{row.rank}</Text>
                  </View>
                </View>
                <Text style={styles.podiumName} numberOfLines={1}>
                  {row.name}
                </Text>
                <Text style={styles.podiumCity}>{row.city}</Text>
                <LinearGradient
                  colors={
                    isCenter
                      ? ["#7C3AED", "#FBBF24"]
                      : ["#94A3B8", "#CBD5E1"]
                  }
                  style={[styles.podiumPlatform, { height: heights[idx] }]}
                >
                  <Text style={styles.podiumIncome}>{formatVnd(row.income)}</Text>
                  <Text style={styles.podiumJobs}>
                    {t("worker.leaderboard.jobsUnit", { count: row.jobs })}
                  </Text>
                </LinearGradient>
              </View>
            );
          })}
        </View>

        <View style={[styles.myCard, workerShadowSoft]}>
          <View style={styles.myRankCircle}>
            <Text style={styles.myRankText}>#{myRank.rank}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.myName}>
              {user?.displayName?.trim() || t("worker.leaderboard.you")} · {t("worker.leaderboard.myRank")}
            </Text>
            <Text style={styles.mySub}>
              {t("worker.leaderboard.myRankStats", {
                jobs: myRank.jobs,
                rating: myRank.rating,
                income: formatVnd(myRank.income),
              })}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={C.textSubtle} />
        </View>

        <Text style={styles.sectionTitle}>
          Top 4 - 10 {periodMeta[period].sub.toLowerCase()}
        </Text>

        <View style={[styles.list, workerShadowSoft]}>
          {rest.map((row, idx) => (
            <View
              key={row.rank}
              style={[styles.listItem, idx < rest.length - 1 && styles.listItemDivider]}
            >
              <Text style={styles.listRank}>#{row.rank}</Text>
              <Image source={{ uri: row.avatar }} style={styles.listAvatar} />
              <View style={{ flex: 1 }}>
                <Text style={styles.listName}>{row.name}</Text>
                <View style={styles.listMetaRow}>
                  <Ionicons name="location-outline" size={11} color={C.textMuted} />
                  <Text style={styles.listMeta}>{row.city}</Text>
                  <View style={styles.dot} />
                  <Ionicons name="star" size={11} color="#7C3AED" />
                  <Text style={styles.listMeta}>{row.rating}</Text>
                </View>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={styles.listIncome}>{formatVnd(row.income)}</Text>
                <Text style={styles.listJobs}>
                  {t("worker.leaderboard.jobsUnit", { count: row.jobs })}
                </Text>
              </View>
            </View>
          ))}
        </View>

        <View style={[styles.rewardCard, workerShadowSoft]}>
          <MaterialCommunityIcons name="trophy" size={26} color="#7C3AED" />
          <View style={{ flex: 1 }}>
            <Text style={styles.rewardTitle}>{t("worker.leaderboard.rewardTitle")}</Text>
            <Text style={styles.rewardSub}>
              {locale === "en"
                ? "Top 1: 2,000,000 VND · Top 2–10: 500,000 VND · Top 11–100: 100,000 VND."
                : "Top 1 nhận 2.000.000đ, Top 2-10 nhận 500.000đ, Top 11-100 nhận 100.000đ."}
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 16, paddingTop: 16, gap: 14 },

  periodRow: {
    flexDirection: "row",
    backgroundColor: C.surface,
    borderRadius: 999,
    padding: 4,
    gap: 4,
  },
  periodBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: "center",
    borderRadius: 999,
  },
  periodBtnActive: { backgroundColor: C.primary },
  periodText: { color: C.textMuted, fontSize: 12, fontWeight: "800" },
  periodTextActive: { color: "#FFFFFF" },

  podiumRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-around",
    gap: 8,
  },
  podiumCol: { flex: 1, alignItems: "center" },
  podiumAvatarWrap: { position: "relative", marginBottom: 6 },
  podiumAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 3,
    borderColor: "#FFFFFF",
  },
  podiumRankBadge: {
    position: "absolute",
    bottom: -4,
    alignSelf: "center",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  podiumRankBadgeGold: { backgroundColor: "#7C3AED" },
  podiumRankBadgeSilver: { backgroundColor: "#94A3B8" },
  podiumRankText: { color: "#FFFFFF", fontSize: 11, fontWeight: "900" },
  podiumName: { color: C.text, fontSize: 12, fontWeight: "800", marginTop: 6 },
  podiumCity: { color: C.textMuted, fontSize: 10, fontWeight: "600", marginBottom: 6 },
  podiumPlatform: {
    width: "100%",
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
    paddingVertical: 8,
    gap: 2,
  },
  podiumIncome: { color: "#FFFFFF", fontSize: 11, fontWeight: "900", textAlign: "center" },
  podiumJobs: { color: "rgba(255,255,255,0.94)", fontSize: 10, fontWeight: "700" },

  myCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    padding: 12,
  },
  myRankCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: C.primaryFaint,
    alignItems: "center",
    justifyContent: "center",
  },
  myRankText: { color: C.primary, fontSize: 13, fontWeight: "900" },
  myName: { color: C.text, fontSize: 13, fontWeight: "800" },
  mySub: { color: C.textMuted, fontSize: 11, fontWeight: "600", marginTop: 2 },

  sectionTitle: {
    color: C.text,
    fontSize: 14,
    fontWeight: "800",
    marginTop: 6,
  },

  list: {
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    overflow: "hidden",
  },
  listItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  listItemDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.divider,
  },
  listRank: { width: 28, color: C.text, fontSize: 12, fontWeight: "900" },
  listAvatar: { width: 36, height: 36, borderRadius: 18 },
  listName: { color: C.text, fontSize: 13, fontWeight: "800" },
  listMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 2,
  },
  listMeta: { color: C.textMuted, fontSize: 11, fontWeight: "600" },
  dot: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: C.textSubtle, marginHorizontal: 4 },
  listIncome: { color: C.primary, fontSize: 12, fontWeight: "900" },
  listJobs: { color: C.textMuted, fontSize: 10, fontWeight: "700", marginTop: 2 },

  rewardCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#FFFBEB",
    borderRadius: workerRadius.lg,
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#FDE68A",
  },
  rewardTitle: { color: "#92400E", fontSize: 13, fontWeight: "800" },
  rewardSub: { color: "#92400E", fontSize: 11, fontWeight: "600", marginTop: 2, lineHeight: 16 },
});
