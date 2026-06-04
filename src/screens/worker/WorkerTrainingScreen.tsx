import React, { useMemo, useState } from "react";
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
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useLocale } from "../../contexts/LocaleContext";
import WorkerScreenHeader from "../../components/worker/WorkerScreenHeader";
import {
  workerColors as C,
  workerRadius,
  workerShadowSoft,
} from "../../theme/workerTheme";

type CourseLevel = "basic" | "intermediate" | "pro";

type Course = {
  id: string;
  title: string;
  level: CourseLevel;
  duration: string;
  lessons: number;
  cover: string;
  progress: number;
  reward: number;
  category: string;
};

export default function WorkerTrainingScreen() {
  const insets = useSafeAreaInsets();
  const { t, locale } = useLocale();
  const allLabel = t("worker.training.tabAll");

  const courses: Course[] = useMemo(() => {
    if (locale === "en") {
      return [
        {
          id: "c-onboarding",
          title: "Quick start with CastNow Partner",
          level: "basic",
          duration: "30 min",
          lessons: 5,
          cover:
            "https://images.unsplash.com/photo-1521737604893-d14cc237f11d?q=80&w=900&auto=format&fit=crop",
          progress: 1,
          reward: 50000,
          category: "Required",
        },
        {
          id: "c-clean",
          title: "Deep home cleaning for new partners",
          level: "basic",
          duration: "1h 10m",
          lessons: 8,
          cover:
            "https://images.unsplash.com/photo-1581578017093-cd30fce4eeb7?q=80&w=900&auto=format&fit=crop",
          progress: 0.6,
          reward: 80000,
          category: "Cleaning",
        },
        {
          id: "c-aircond",
          title: "AC cleaning & maintenance standards",
          level: "intermediate",
          duration: "2 hours",
          lessons: 12,
          cover:
            "https://images.unsplash.com/photo-1581094651181-35942459ef62?q=80&w=900&auto=format&fit=crop",
          progress: 0.25,
          reward: 120000,
          category: "HVAC",
        },
        {
          id: "c-soft",
          title: "5-star customer communication",
          level: "basic",
          duration: "45 min",
          lessons: 6,
          cover:
            "https://images.unsplash.com/photo-1573164574572-cb89e39749b4?q=80&w=900&auto=format&fit=crop",
          progress: 0,
          reward: 60000,
          category: "Soft skills",
        },
        {
          id: "c-pro",
          title: "Interior installation workflow",
          level: "pro",
          duration: "3 hours",
          lessons: 15,
          cover:
            "https://images.unsplash.com/photo-1503389152951-9f343605f61e?q=80&w=900&auto=format&fit=crop",
          progress: 0,
          reward: 200000,
          category: "Technical",
        },
      ];
    }
    return [
      {
        id: "c-onboarding",
        title: "Khởi đầu nhanh cùng CastNow Partner",
        level: "basic",
        duration: "30 phút",
        lessons: 5,
        cover:
          "https://images.unsplash.com/photo-1521737604893-d14cc237f11d?q=80&w=900&auto=format&fit=crop",
        progress: 1,
        reward: 50000,
        category: "Bắt buộc",
      },
      {
        id: "c-clean",
        title: "Quy tắc ứng xử & an toàn trên set cho đối tác mới",
        level: "basic",
        duration: "1 giờ 10 phút",
        lessons: 8,
        cover:
          "https://images.unsplash.com/photo-1581578017093-cd30fce4eeb7?q=80&w=900&auto=format&fit=crop",
        progress: 0.6,
        reward: 80000,
        category: "Casting",
      },
      {
        id: "c-aircond",
        title: "Vệ sinh & bảo trì máy lạnh chuẩn kỹ thuật",
        level: "intermediate",
        duration: "2 giờ",
        lessons: 12,
        cover:
          "https://images.unsplash.com/photo-1581094651181-35942459ef62?q=80&w=900&auto=format&fit=crop",
        progress: 0.25,
        reward: 120000,
        category: "Điện lạnh",
      },
      {
        id: "c-soft",
        title: "Kỹ năng giao tiếp với khách 5 sao",
        level: "basic",
        duration: "45 phút",
        lessons: 6,
        cover:
          "https://images.unsplash.com/photo-1573164574572-cb89e39749b4?q=80&w=900&auto=format&fit=crop",
        progress: 0,
        reward: 60000,
        category: "Kỹ năng mềm",
      },
      {
        id: "c-pro",
        title: "Quy trình thi công lắp đặt nội thất",
        level: "pro",
        duration: "3 giờ",
        lessons: 15,
        cover:
          "https://images.unsplash.com/photo-1503389152951-9f343605f61e?q=80&w=900&auto=format&fit=crop",
        progress: 0,
        reward: 200000,
        category: "Kỹ thuật",
      },
    ];
  }, [locale]);

  const levelMeta: Record<CourseLevel, { label: string; color: string; bg: string }> = useMemo(
    () => ({
      basic: { label: t("worker.training.levelBasic"), color: "#0369A1", bg: "#E0F2FE" },
      intermediate: { label: t("worker.training.levelIntermediate"), color: "#B45309", bg: "#FEF3C7" },
      pro: { label: t("worker.training.levelPro"), color: "#6D28D9", bg: "#EDE9FE" },
    }),
    [t],
  );

  const tabs = useMemo(
    () => [allLabel, ...Array.from(new Set(courses.map((c) => c.category)))],
    [allLabel, courses],
  );

  const [activeTab, setActiveTab] = useState(allLabel);

  const filtered = useMemo(
    () => (activeTab === allLabel ? courses : courses.filter((c) => c.category === activeTab)),
    [activeTab, allLabel, courses],
  );

  const totalEarned = courses
    .filter((c) => c.progress >= 1)
    .reduce((sum, c) => sum + c.reward, 0);

  const inProgress = courses.filter((c) => c.progress > 0 && c.progress < 1).length;

  const open = (course: Course) => {
    Alert.alert(
      course.title,
      t("worker.training.courseAlertBody", {
        lessons: course.lessons,
        duration: course.duration,
        reward: `${course.reward.toLocaleString("vi-VN")}đ`,
      }),
      [
        { text: t("worker.common.later"), style: "cancel" },
        {
          text: course.progress > 0 ? t("worker.training.alertContinue") : t("worker.training.alertStart"),
          onPress: () => {},
        },
      ],
    );
  };

  return (
    <View style={styles.safe}>
      <WorkerScreenHeader
        title={t("worker.training.title")}
        subtitle={t("worker.training.subtitle")}
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.summaryCard, workerShadowSoft]}>
          <View style={styles.summaryItem}>
            <MaterialCommunityIcons name="medal-outline" size={22} color={C.primary} />
            <Text style={styles.summaryValue}>
              {courses.filter((c) => c.progress >= 1).length}
            </Text>
            <Text style={styles.summaryLabel}>{t("worker.training.summaryCompleted")}</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Ionicons name="time-outline" size={22} color={C.primary} />
            <Text style={styles.summaryValue}>{inProgress}</Text>
            <Text style={styles.summaryLabel}>{t("worker.training.inProgressLabel")}</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <MaterialCommunityIcons name="cash" size={22} color="#10B981" />
            <Text style={[styles.summaryValue, { color: "#10B981" }]}>
              {totalEarned.toLocaleString("vi-VN")}đ
            </Text>
            <Text style={styles.summaryLabel}>{t("worker.training.summaryReward")}</Text>
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabBar}
        >
          {tabs.map((tab) => {
            const active = tab === activeTab;
            return (
              <Pressable
                key={tab}
                onPress={() => setActiveTab(tab)}
                style={[styles.tabBtn, active && styles.tabBtnActive]}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>{tab}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {filtered.map((c) => {
          const meta = levelMeta[c.level];
          const progressPct = Math.round(c.progress * 100);
          return (
            <Pressable key={c.id} style={[styles.courseCard, workerShadowSoft]} onPress={() => open(c)}>
              <Image source={{ uri: c.cover }} style={styles.courseCover} />
              <View style={styles.courseBody}>
                <View style={styles.courseTopRow}>
                  <View style={[styles.levelChip, { backgroundColor: meta.bg }]}>
                    <Text style={[styles.levelChipText, { color: meta.color }]}>
                      {meta.label}
                    </Text>
                  </View>
                  <View style={styles.rewardChip}>
                    <MaterialCommunityIcons name="cash" size={12} color="#166534" />
                    <Text style={styles.rewardChipText}>
                      +{c.reward.toLocaleString("vi-VN")}đ
                    </Text>
                  </View>
                </View>
                <Text style={styles.courseTitle} numberOfLines={2}>
                  {c.title}
                </Text>
                <View style={styles.courseMetaRow}>
                  <Ionicons name="time-outline" size={12} color={C.textMuted} />
                  <Text style={styles.courseMetaText}>{c.duration}</Text>
                  <View style={styles.metaSep} />
                  <MaterialCommunityIcons
                    name="play-circle-outline"
                    size={12}
                    color={C.textMuted}
                  />
                  <Text style={styles.courseMetaText}>
                    {t("worker.training.lessonsUnit", { count: c.lessons })}
                  </Text>
                </View>

                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
                </View>
                <Text style={styles.progressText}>
                  {c.progress >= 1
                    ? t("worker.training.statusDone")
                    : c.progress > 0
                      ? t("worker.training.statusInProgress", { pct: progressPct })
                      : t("worker.training.statusNotStarted")}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 16, paddingTop: 16, gap: 12 },

  summaryCard: {
    flexDirection: "row",
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    paddingVertical: 14,
    alignItems: "center",
  },
  summaryItem: { flex: 1, alignItems: "center", gap: 4 },
  summaryValue: { color: C.text, fontSize: 16, fontWeight: "900" },
  summaryLabel: { color: C.textMuted, fontSize: 10, fontWeight: "700" },
  summaryDivider: {
    width: StyleSheet.hairlineWidth,
    height: 36,
    backgroundColor: C.border,
  },

  tabBar: { gap: 6, paddingVertical: 4, paddingRight: 6 },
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

  courseCard: {
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    overflow: "hidden",
  },
  courseCover: { width: "100%", height: 130 },
  courseBody: { padding: 14, gap: 6 },
  courseTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  levelChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  levelChipText: { fontSize: 10, fontWeight: "800" },
  rewardChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: "#DCFCE7",
    borderRadius: 999,
  },
  rewardChipText: { color: "#166534", fontSize: 10, fontWeight: "800" },
  courseTitle: { color: C.text, fontSize: 14, fontWeight: "800", lineHeight: 19 },
  courseMetaRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  courseMetaText: { color: C.textMuted, fontSize: 11, fontWeight: "600" },
  metaSep: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: C.textSubtle,
    marginHorizontal: 4,
  },
  progressTrack: {
    marginTop: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: C.surfaceAlt,
    overflow: "hidden",
  },
  progressFill: { height: 6, backgroundColor: C.primary, borderRadius: 3 },
  progressText: { color: C.textMuted, fontSize: 11, fontWeight: "700" },
});
