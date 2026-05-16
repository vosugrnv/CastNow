import React, { useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import WorkerScreenHeader from "../../components/worker/WorkerScreenHeader";
import {
  formatVnd,
  workerColors as C,
  workerRadius,
  workerShadowSoft,
} from "../../theme/workerTheme";

type TxKind = "earning" | "topup" | "withdraw" | "fee" | "bonus";
type Tx = {
  id: string;
  kind: TxKind;
  title: string;
  meta: string;
  amount: number;
  date: string;
  day: string;
};

const meta: Record<TxKind, { icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"]; label: string; color: string; bg: string; sign: "+" | "-" }> = {
  earning: { icon: "cash-plus", label: "Thu nhập", color: "#166534", bg: "#DCFCE7", sign: "+" },
  topup: { icon: "arrow-down-bold-circle-outline", label: "Nạp tiền", color: "#0369A1", bg: "#E0F2FE", sign: "+" },
  withdraw: { icon: "arrow-up-bold-circle-outline", label: "Rút tiền", color: "#B91C1C", bg: "#FEE2E2", sign: "-" },
  fee: { icon: "alert-octagon-outline", label: "Phí nền tảng", color: "#92400E", bg: "#FEF3C7", sign: "-" },
  bonus: { icon: "gift-outline", label: "Thưởng CastNow", color: "#6D28D9", bg: "#EDE9FE", sign: "+" },
};

const transactions: Tx[] = [
  { id: "t1", kind: "earning", title: "Đơn WO-1024 · Dọn dẹp nhà", meta: "Khách: Ngọc Mai", amount: 420000, date: "06/05 · 15:00", day: "Hôm nay" },
  { id: "t2", kind: "fee", title: "Phí nền tảng đơn WO-1024", meta: "Tỉ lệ 15%", amount: 63000, date: "06/05 · 15:00", day: "Hôm nay" },
  { id: "t3", kind: "earning", title: "Đơn WO-1023 · Vệ sinh máy lạnh", meta: "Khách: Lan Chi", amount: 350000, date: "06/05 · 11:00", day: "Hôm nay" },
  { id: "t4", kind: "withdraw", title: "Rút về Vietcombank ••0193", meta: "Lệnh rút #WD-3221", amount: 1200000, date: "05/05 · 20:10", day: "Hôm qua" },
  { id: "t5", kind: "earning", title: "Đơn WO-1018 · Vệ sinh máy lạnh", meta: "Khách: Lan Chi", amount: 350000, date: "05/05 · 15:40", day: "Hôm qua" },
  { id: "t6", kind: "bonus", title: "Thưởng đào tạo: Vệ sinh chuyên sâu", meta: "Hoàn thành khoá", amount: 80000, date: "04/05 · 09:00", day: "04/05" },
  { id: "t7", kind: "topup", title: "Nạp ví từ MoMo", meta: "Mã GD #TP-9912", amount: 300000, date: "04/05 · 08:30", day: "04/05" },
  { id: "t8", kind: "earning", title: "Đơn WO-1011 · Dọn dẹp theo giờ", meta: "Khách: Hoàng Long", amount: 300000, date: "03/05 · 10:30", day: "03/05" },
];

const filterTabs: { id: "all" | "income" | "expense"; label: string }[] = [
  { id: "all", label: "Tất cả" },
  { id: "income", label: "Tiền vào" },
  { id: "expense", label: "Tiền ra" },
];

const periodTabs: { id: "today" | "week" | "month" | "all"; label: string }[] = [
  { id: "today", label: "Hôm nay" },
  { id: "week", label: "7 ngày" },
  { id: "month", label: "30 ngày" },
  { id: "all", label: "Tất cả" },
];

export default function WorkerStatementScreen() {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<"all" | "income" | "expense">("all");
  const [period, setPeriod] = useState<"today" | "week" | "month" | "all">("week");

  const filtered = useMemo(() => {
    let list = transactions;
    if (tab === "income") {
      list = list.filter((t) => meta[t.kind].sign === "+");
    } else if (tab === "expense") {
      list = list.filter((t) => meta[t.kind].sign === "-");
    }
    return list;
  }, [tab]);

  const grouped = useMemo(() => {
    const map = new Map<string, Tx[]>();
    for (const t of filtered) {
      if (!map.has(t.day)) map.set(t.day, []);
      map.get(t.day)!.push(t);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of filtered) {
      const sign = meta[t.kind].sign;
      if (sign === "+") income += t.amount;
      else expense += t.amount;
    }
    return { income, expense, net: income - expense };
  }, [filtered]);

  return (
    <View style={styles.safe}>
      <WorkerScreenHeader
        title="Sao kê chi tiết"
        subtitle="Theo dõi mọi giao dịch trong ví Partner."
        rightIcon="download-outline"
        onRightPress={() =>
          Alert.alert("Xuất sao kê", "Tệp PDF sẽ được gửi qua email trong 5 phút.")
        }
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.summaryCard, workerShadowSoft]}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>Tiền vào</Text>
            <Text style={[styles.summaryValue, { color: "#166534" }]}>+{formatVnd(summary.income)}</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>Tiền ra</Text>
            <Text style={[styles.summaryValue, { color: "#B91C1C" }]}>-{formatVnd(summary.expense)}</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>Số dư ròng</Text>
            <Text style={[styles.summaryValue, { color: C.primary }]}>
              {summary.net >= 0 ? "+" : "-"}
              {formatVnd(Math.abs(summary.net))}
            </Text>
          </View>
        </View>

        <View style={styles.tabRow}>
          {filterTabs.map((t) => {
            const active = t.id === tab;
            return (
              <Pressable
                key={t.id}
                style={[styles.tabBtn, active && styles.tabBtnActive]}
                onPress={() => setTab(t.id)}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>{t.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.periodRow}
        >
          {periodTabs.map((p) => {
            const active = p.id === period;
            return (
              <Pressable
                key={p.id}
                style={[styles.periodBtn, active && styles.periodBtnActive]}
                onPress={() => setPeriod(p.id)}
              >
                <Text style={[styles.periodText, active && styles.periodTextActive]}>
                  {p.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {grouped.length === 0 ? (
          <View style={[styles.emptyCard, workerShadowSoft]}>
            <MaterialCommunityIcons name="text-search" size={36} color={C.textSubtle} />
            <Text style={styles.emptyText}>Chưa có giao dịch trong khoảng này</Text>
          </View>
        ) : (
          grouped.map(([day, list]) => (
            <View key={day} style={{ gap: 8 }}>
              <Text style={styles.dayHeading}>{day}</Text>
              <View style={[styles.list, workerShadowSoft]}>
                {list.map((t, idx) => {
                  const m = meta[t.kind];
                  return (
                    <View
                      key={t.id}
                      style={[styles.item, idx < list.length - 1 && styles.itemDivider]}
                    >
                      <View style={[styles.itemIcon, { backgroundColor: m.bg }]}>
                        <MaterialCommunityIcons name={m.icon} size={18} color={m.color} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.itemTitle} numberOfLines={2}>
                          {t.title}
                        </Text>
                        <Text style={styles.itemMeta} numberOfLines={1}>
                          {m.label} · {t.meta} · {t.date}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.itemAmount,
                          { color: m.sign === "+" ? "#166534" : "#B91C1C" },
                        ]}
                      >
                        {m.sign}
                        {formatVnd(t.amount)}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>
          ))
        )}

        <Pressable
          style={styles.exportBtn}
          onPress={() => Alert.alert("Xuất sao kê", "Bản PDF sẽ gửi qua email đăng ký Partner.")}
        >
          <Ionicons name="document-text-outline" size={16} color={C.primary} />
          <Text style={styles.exportText}>Xuất bản sao kê PDF / Excel</Text>
        </Pressable>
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
    padding: 14,
    alignItems: "center",
  },
  summaryItem: { flex: 1, alignItems: "center", gap: 4 },
  summaryLabel: { color: C.textMuted, fontSize: 11, fontWeight: "700" },
  summaryValue: { fontSize: 14, fontWeight: "900" },
  summaryDivider: {
    width: StyleSheet.hairlineWidth,
    height: 32,
    backgroundColor: C.border,
  },

  tabRow: {
    flexDirection: "row",
    backgroundColor: C.surface,
    borderRadius: 999,
    padding: 4,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: "center",
    borderRadius: 999,
  },
  tabBtnActive: { backgroundColor: C.primary },
  tabText: { color: C.textMuted, fontSize: 12, fontWeight: "800" },
  tabTextActive: { color: "#FFFFFF" },

  periodRow: { flexDirection: "row", gap: 6, paddingVertical: 4, paddingRight: 6 },
  periodBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: C.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
  },
  periodBtnActive: { backgroundColor: C.primaryFaint, borderColor: C.primarySoft },
  periodText: { color: C.textMuted, fontSize: 12, fontWeight: "800" },
  periodTextActive: { color: C.primary },

  emptyCard: {
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    paddingVertical: 30,
    alignItems: "center",
    gap: 8,
  },
  emptyText: { color: C.textMuted, fontSize: 13, fontWeight: "700" },

  dayHeading: {
    color: C.textMuted,
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },

  list: {
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    overflow: "hidden",
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  itemDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.divider,
  },
  itemIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  itemTitle: { color: C.text, fontSize: 13, fontWeight: "800" },
  itemMeta: { color: C.textMuted, fontSize: 11, fontWeight: "600", marginTop: 2 },
  itemAmount: { fontSize: 13, fontWeight: "900" },

  exportBtn: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 48,
    borderRadius: workerRadius.lg,
    backgroundColor: C.primaryFaint,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.primarySoft,
  },
  exportText: { color: C.primary, fontWeight: "800", fontSize: 13 },
});
