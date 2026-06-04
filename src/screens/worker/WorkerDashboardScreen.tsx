import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { useLocale } from "../../contexts/LocaleContext";
import { revenueTrend, workerRevenue } from "../../data/workerMock";

const money = (value: number) =>
  `${new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 }).format(value)} đ`;

export default function WorkerDashboardScreen() {
  const { t } = useLocale();
  const maxValue = Math.max(...revenueTrend.map((item) => item.value));

  return (
    <ScrollView style={styles.safe} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.screenTitle}>{t("worker.dashboard.title")}</Text>

      <View style={styles.summaryCard}>
        <View>
          <Text style={styles.cardLabel}>{t("worker.dashboard.revenueToday")}</Text>
          <Text style={styles.todayValue}>{money(workerRevenue.today)}</Text>
        </View>
        <View style={styles.rateBadge}>
          <Ionicons name="checkmark-circle" size={16} color="#16A34A" />
          <Text style={styles.rateText}>
            {t("worker.dashboard.completion", { rate: workerRevenue.completionRate })}
          </Text>
        </View>
      </View>

      <View style={styles.gridRow}>
        <View style={styles.metricCard}>
          <Text style={styles.metricLabel}>{t("worker.dashboard.week")}</Text>
          <Text style={styles.metricValue}>{money(workerRevenue.week)}</Text>
        </View>
        <View style={styles.metricCard}>
          <Text style={styles.metricLabel}>{t("worker.dashboard.month")}</Text>
          <Text style={styles.metricValue}>{money(workerRevenue.month)}</Text>
        </View>
      </View>

      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>{t("worker.dashboard.chartTitle")}</Text>
        <View style={styles.chartWrap}>
          {revenueTrend.map((item) => (
            <View key={item.label} style={styles.barItem}>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { height: `${Math.max(10, (item.value / maxValue) * 100)}%` }]} />
              </View>
              <Text style={styles.barLabel}>{item.label}</Text>
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F5F7FB" },
  content: { padding: 16, paddingBottom: 120, gap: 12 },
  screenTitle: { fontSize: 24, fontWeight: "800", color: "#0F172A", marginBottom: 2 },
  summaryCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#E6ECF3",
    padding: 16,
    gap: 12,
  },
  cardLabel: { color: "#64748B", fontSize: 13, fontWeight: "600" },
  todayValue: { marginTop: 4, fontSize: 26, fontWeight: "800", color: "#0B1220" },
  rateBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#EAF9EF",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  rateText: { color: "#15803D", fontSize: 12, fontWeight: "700" },
  gridRow: { flexDirection: "row", gap: 12 },
  metricCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E6ECF3",
    padding: 14,
    gap: 6,
  },
  metricLabel: { color: "#64748B", fontSize: 13, fontWeight: "600" },
  metricValue: { color: "#0F172A", fontSize: 17, fontWeight: "800" },
  chartCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#E6ECF3",
    padding: 16,
  },
  chartTitle: { fontSize: 16, fontWeight: "800", color: "#0F172A", marginBottom: 14 },
  chartWrap: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", height: 180 },
  barItem: { alignItems: "center", width: 32 },
  barTrack: {
    width: 24,
    height: 145,
    backgroundColor: "#EEF3FB",
    borderRadius: 999,
    justifyContent: "flex-end",
    overflow: "hidden",
  },
  barFill: { width: "100%", backgroundColor: "#0EA5E9", borderRadius: 999, minHeight: 8 },
  barLabel: { marginTop: 8, fontSize: 11, color: "#64748B", fontWeight: "700" },
});
