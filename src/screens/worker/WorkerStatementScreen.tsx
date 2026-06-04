import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useLocale } from "../../contexts/LocaleContext";
import { useUser } from "../../contexts/UserContext";
import { isSupabaseConfigured } from "../../lib/supabase";
import { listCustomerWalletTransactions, type WalletTransaction } from "../../lib/supabaseService";
import {
  formatWalletTxDayHeading,
  formatWalletTxTime,
  walletTxListItemTitle,
  workerWalletAmountSign,
  workerWalletRowKind,
} from "../../lib/workerWalletTxDisplay";
import WorkerScreenHeader from "../../components/worker/WorkerScreenHeader";
import {
  formatVnd,
  workerColors as C,
  workerRadius,
  workerShadowSoft,
} from "../../theme/workerTheme";

type StmtKind = "earning" | "topup" | "withdraw" | "adjustment" | "other";

type StmtRow = {
  id: string;
  kind: StmtKind;
  title: string;
  meta: string;
  amount: number;
  sign: "+" | "-";
  createdAt: string;
};

function mapStmtKind(tx: WalletTransaction): StmtKind {
  const k = workerWalletRowKind(tx);
  if (k === "earning" || k === "topup" || k === "withdraw" || k === "adjustment") return k;
  const ty = (tx.txType || "").toLowerCase();
  if (ty === "refund") return "topup";
  return "other";
}

function inPeriod(iso: string, period: "today" | "week" | "month" | "all"): boolean {
  if (period === "all") return true;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  if (period === "today") {
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  }
  if (period === "week") {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - 6);
    return d >= start && d <= now;
  }
  if (period === "month") {
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  }
  return true;
}

export default function WorkerStatementScreen() {
  const insets = useSafeAreaInsets();
  const { t, locale } = useLocale();
  const { user } = useUser();
  const uid = user?.authUid?.trim() ?? "";

  const [tab, setTab] = useState<"all" | "income" | "expense">("all");
  const [period, setPeriod] = useState<"today" | "week" | "month" | "all">("week");
  const [raw, setRaw] = useState<WalletTransaction[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!uid || !isSupabaseConfigured) {
      setRaw([]);
      return;
    }
    setLoading(true);
    try {
      const txs = await listCustomerWalletTransactions(uid, 120);
      setRaw(txs);
    } finally {
      setLoading(false);
    }
  }, [uid]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const meta = useMemo(
    () =>
      ({
        earning: {
          icon: "cash-plus" as const,
          label: t("worker.statement.typeEarning"),
          color: "#166534",
          bg: "#DCFCE7",
          sign: "+" as const,
        },
        topup: {
          icon: "arrow-down-bold-circle-outline" as const,
          label: t("worker.wallet.txLabelTopup"),
          color: "#0369A1",
          bg: "#E0F2FE",
          sign: "+" as const,
        },
        withdraw: {
          icon: "arrow-up-bold-circle-outline" as const,
          label: t("worker.statement.typeWithdraw"),
          color: "#B91C1C",
          bg: "#FEE2E2",
          sign: "-" as const,
        },
        adjustment: {
          icon: "swap-horizontal" as const,
          label: t("worker.statement.typeAdjustment"),
          color: "#92400E",
          bg: "#FEF3C7",
          sign: "-" as const,
        },
        other: {
          icon: "wallet-outline" as const,
          label: t("worker.statement.typeOther"),
          color: "#475569",
          bg: "#F1F5F9",
          sign: "+" as const,
        },
      }) satisfies Record<
        StmtKind,
        {
          icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
          label: string;
          color: string;
          bg: string;
          sign: "+" | "-";
        }
      >,
    [t],
  );

  const rows = useMemo(() => {
    const out: StmtRow[] = [];
    for (const tx of raw) {
      const st = (tx.status || "").toLowerCase();
      if (st === "failed" || st === "cancelled") continue;
      if (!inPeriod(tx.createdAt, period)) continue;

      const kind = mapStmtKind(tx);
      const { sign, abs } = workerWalletAmountSign(tx);
      const m = meta[kind];
      const fallback =
        kind === "earning"
          ? t("worker.wallet.txFallbackEarning")
          : kind === "topup"
            ? t("worker.wallet.txFallbackTopup")
            : t("worker.wallet.txFallbackOther");
      const title = walletTxListItemTitle(tx, fallback);
      const statusBit = st !== "succeeded" ? ` · ${t("worker.wallet.txStatusPending")}` : "";
      const metaLine = `${m.label}${statusBit} · ${formatWalletTxTime(tx.createdAt, locale)}`;
      out.push({
        id: tx.id,
        kind,
        title,
        meta: metaLine,
        amount: abs,
        sign,
        createdAt: tx.createdAt,
      });
    }
    out.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return out;
  }, [locale, meta, period, raw, t]);

  const filtered = useMemo(() => {
    if (tab === "income") return rows.filter((r) => r.sign === "+");
    if (tab === "expense") return rows.filter((r) => r.sign === "-");
    return rows;
  }, [rows, tab]);

  const grouped = useMemo(() => {
    const map = new Map<string, StmtRow[]>();
    for (const r of filtered) {
      const day = formatWalletTxDayHeading(r.createdAt, locale, {
        today: t("worker.wallet.dayToday"),
        yesterday: t("worker.wallet.dayYesterday"),
      });
      if (!map.has(day)) map.set(day, []);
      map.get(day)!.push(r);
    }
    return Array.from(map.entries());
  }, [filtered, locale, t]);

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const r of filtered) {
      if (r.sign === "+") income += r.amount;
      else expense += r.amount;
    }
    return { income, expense, net: income - expense };
  }, [filtered]);

  const filterTabs: { id: "all" | "income" | "expense"; label: string }[] = useMemo(
    () => [
      { id: "all", label: t("worker.statement.filterAll") },
      { id: "income", label: t("worker.statement.filterIncome") },
      { id: "expense", label: t("worker.statement.filterExpense") },
    ],
    [t],
  );

  const periodTabs: { id: "today" | "week" | "month" | "all"; label: string }[] = useMemo(
    () => [
      { id: "today", label: t("worker.statement.periodToday") },
      { id: "week", label: t("worker.statement.periodWeek") },
      { id: "month", label: t("worker.statement.periodMonth") },
      { id: "all", label: t("worker.statement.periodAll") },
    ],
    [t],
  );

  return (
    <View style={styles.safe}>
      <WorkerScreenHeader
        title={t("worker.statement.title")}
        subtitle={t("worker.statement.subtitle")}
        rightIcon="download-outline"
        onRightPress={() =>
          Alert.alert(t("worker.statement.exportAlertTitle"), t("worker.statement.exportAlertBody"))
        }
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator color={C.primary} />
            <Text style={styles.loadingText}>{t("worker.statement.loading")}</Text>
          </View>
        ) : null}

        <View style={[styles.summaryCard, workerShadowSoft]}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>{t("worker.statement.summaryIn")}</Text>
            <Text style={[styles.summaryValue, { color: "#166534" }]}>+{formatVnd(summary.income)}</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>{t("worker.statement.summaryOut")}</Text>
            <Text style={[styles.summaryValue, { color: "#B91C1C" }]}>-{formatVnd(summary.expense)}</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>{t("worker.statement.summaryNet")}</Text>
            <Text style={[styles.summaryValue, { color: C.primary }]}>
              {summary.net >= 0 ? "+" : "-"}
              {formatVnd(Math.abs(summary.net))}
            </Text>
          </View>
        </View>

        <View style={styles.tabRow}>
          {filterTabs.map((x) => {
            const active = x.id === tab;
            return (
              <Pressable
                key={x.id}
                style={[styles.tabBtn, active && styles.tabBtnActive]}
                onPress={() => setTab(x.id)}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>{x.label}</Text>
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
                <Text style={[styles.periodText, active && styles.periodTextActive]}>{p.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {grouped.length === 0 ? (
          <View style={[styles.emptyCard, workerShadowSoft]}>
            <MaterialCommunityIcons name="text-search" size={36} color={C.textSubtle} />
            <Text style={styles.emptyText}>{t("worker.wallet.historyEmpty")}</Text>
          </View>
        ) : (
          grouped.map(([day, list]) => (
            <View key={day} style={{ gap: 8 }}>
              <Text style={styles.dayHeading}>{day}</Text>
              <View style={[styles.list, workerShadowSoft]}>
                {list.map((row, idx) => {
                  const m = meta[row.kind];
                  return (
                    <View
                      key={row.id}
                      style={[styles.item, idx < list.length - 1 && styles.itemDivider]}
                    >
                      <View style={[styles.itemIcon, { backgroundColor: m.bg }]}>
                        <MaterialCommunityIcons name={m.icon} size={18} color={m.color} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.itemTitle} numberOfLines={2}>
                          {row.title}
                        </Text>
                        <Text style={styles.itemMeta} numberOfLines={2}>
                          {row.meta}
                        </Text>
                      </View>
                      <Text
                        style={[styles.itemAmount, { color: row.sign === "+" ? "#166534" : "#B91C1C" }]}
                      >
                        {row.sign}
                        {formatVnd(row.amount)}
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
          onPress={() =>
            Alert.alert(t("worker.statement.exportAlertTitle"), t("worker.statement.exportAlertBody"))
          }
        >
          <MaterialCommunityIcons name="file-chart-outline" size={16} color={C.primary} />
          <Text style={styles.exportText}>{t("worker.statement.export")}</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 16, paddingTop: 16, gap: 12 },

  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 4,
  },
  loadingText: { color: C.textMuted, fontSize: 13, fontWeight: "600" },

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
