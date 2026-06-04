import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useNavigation } from "@react-navigation/native";

import { useLocale } from "../../contexts/LocaleContext";
import { useUser } from "../../contexts/UserContext";
import { isSupabaseConfigured } from "../../lib/supabase";
import {
  getCustomerWalletSummary,
  listCustomerWalletTransactions,
  type WalletTransaction,
} from "../../lib/supabaseService";
import {
  formatWalletTxTime,
  walletTxListItemTitle,
  workerWalletAmountSign,
  workerWalletRowKind,
} from "../../lib/workerWalletTxDisplay";
import type { WorkerStackNavigationProp } from "../../navigation/workerStackTypes";
import {
  formatVnd,
  workerColors as C,
  workerRadius,
  workerShadow,
  workerShadowSoft,
} from "../../theme/workerTheme";

type RowKind = ReturnType<typeof workerWalletRowKind>;

type DisplayTx = {
  id: string;
  rowKind: RowKind;
  title: string;
  timeLine: string;
  sign: "+" | "-";
  amountAbs: number;
};

export default function WorkerWalletScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<WorkerStackNavigationProp<"WorkerOrders">>();
  const { t, locale } = useLocale();
  const { user } = useUser();
  const uid = user?.authUid?.trim() ?? "";

  const [balance, setBalance] = useState(0);
  const [pending, setPending] = useState(0);
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<WalletTransaction[]>([]);
  const [hideBalance, setHideBalance] = useState(false);

  const loadWallet = useCallback(async () => {
    if (!uid || !isSupabaseConfigured) {
      setBalance(0);
      setPending(0);
      setHistory([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [summary, txs] = await Promise.all([
        getCustomerWalletSummary(uid),
        listCustomerWalletTransactions(uid, 80),
      ]);
      setBalance(summary.availableBalance);
      setPending(summary.pendingBalance);
      setHistory(txs);
    } finally {
      setLoading(false);
    }
  }, [uid]);

  useFocusEffect(
    useCallback(() => {
      void loadWallet();
    }, [loadWallet]),
  );

  const openTopUp = () => {
    navigation.navigate("CastNowWalletTopUp", { availableBalance: balance });
  };

  const labelForKind = useCallback(
    (k: RowKind) => {
      switch (k) {
        case "earning":
          return t("worker.wallet.txLabelEarning");
        case "topup":
          return t("worker.wallet.txLabelTopup");
        case "withdraw":
          return t("worker.wallet.txLabelWithdraw");
        case "adjustment":
          return t("worker.wallet.txLabelAdjustment");
        default:
          return t("worker.wallet.txLabelOther");
      }
    },
    [t],
  );

  const txMeta = useMemo(
    () => ({
      earning: { icon: "cash-plus" as const, color: "#166534", bg: "#DCFCE7" },
      topup: { icon: "arrow-down-bold-circle-outline" as const, color: "#0369A1", bg: "#E0F2FE" },
      withdraw: { icon: "arrow-up-bold-circle-outline" as const, color: "#B91C1C", bg: "#FEE2E2" },
      adjustment: { icon: "swap-horizontal" as const, color: "#92400E", bg: "#FEF3C7" },
      other: { icon: "wallet-outline" as const, color: "#475569", bg: "#F1F5F9" },
    }),
    [],
  );

  const displayHistory: DisplayTx[] = useMemo(() => {
    const rows: DisplayTx[] = [];
    for (const tx of history) {
      const st = (tx.status || "").toLowerCase();
      if (st === "failed" || st === "cancelled") continue;
      const rk = workerWalletRowKind(tx);
      const { sign, abs } = workerWalletAmountSign(tx);
      const fallback =
        rk === "earning"
          ? t("worker.wallet.txFallbackEarning")
          : rk === "topup"
            ? t("worker.wallet.txFallbackTopup")
            : t("worker.wallet.txFallbackOther");
      const label = labelForKind(rk);
      const time = formatWalletTxTime(tx.createdAt, locale);
      const pendingSuffix = st !== "succeeded" ? ` · ${t("worker.wallet.txStatusPending")}` : "";
      rows.push({
        id: tx.id,
        rowKind: rk,
        title: walletTxListItemTitle(tx, fallback),
        timeLine: `${label} · ${time}${pendingSuffix}`,
        sign,
        amountAbs: abs,
      });
    }
    return rows.slice(0, 8);
  }, [history, labelForKind, locale, t]);

  const scrollBottomPad = insets.bottom + 120;

  return (
    <View style={styles.safe}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: scrollBottomPad }]}
      >
        <LinearGradient
          colors={[C.primaryDeep, C.primary, C.primaryLight]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroSection}
        >
          <View style={styles.heroBlob} />
          <View style={[styles.heroInner, { paddingTop: insets.top + 14 }]}>
            <Text style={styles.heroTitle}>{t("worker.wallet.title")}</Text>
            <Text style={styles.heroSubtitle}>{t("worker.wallet.subtitle")}</Text>

            <View style={[styles.balanceCard, workerShadow]}>
              <View style={styles.balanceTopRow}>
                <View style={styles.balanceIconWrap}>
                  <MaterialCommunityIcons name="wallet-outline" size={22} color="#FFFFFF" />
                </View>
                <View style={styles.balanceTextCol}>
                  <Text style={styles.balanceLabel}>{t("worker.wallet.balanceLabel")}</Text>
                  <Text style={styles.balanceValue} numberOfLines={1} adjustsFontSizeToFit>
                    {loading ? "…" : hideBalance ? "••••••" : formatVnd(balance)}
                  </Text>
                </View>
                <Pressable
                  style={styles.balanceEyeBtn}
                  hitSlop={8}
                  onPress={() => setHideBalance((v) => !v)}
                  accessibilityRole="button"
                  accessibilityLabel={t("worker.wallet.toggleBalanceA11y")}
                >
                  <Ionicons name={hideBalance ? "eye-off-outline" : "eye-outline"} size={18} color="#FFFFFF" />
                </Pressable>
              </View>

              <View style={styles.balancePendingRow}>
                <Ionicons name="time-outline" size={13} color="rgba(255,255,255,0.9)" />
                <Text style={styles.balancePendingText}>
                  {t("worker.wallet.pending", { amount: formatVnd(pending) })}
                </Text>
              </View>
            </View>
          </View>
        </LinearGradient>

        <View style={styles.body}>
          <View style={styles.actionRow}>
            <Pressable style={styles.actionBtn} onPress={openTopUp}>
              <View style={[styles.actionIconWrap, { backgroundColor: "#E0F2FE" }]}>
                <MaterialCommunityIcons name="arrow-down-bold" size={18} color="#0369A1" />
              </View>
              <Text style={styles.actionText} numberOfLines={2}>
                {t("worker.wallet.actionTopup")}
              </Text>
            </Pressable>
            <Pressable style={styles.actionBtn} onPress={() => navigation.navigate("WorkerQrCollect")}>
              <View style={[styles.actionIconWrap, { backgroundColor: "#FEF3C7" }]}>
                <MaterialCommunityIcons name="qrcode" size={18} color="#B45309" />
              </View>
              <Text style={styles.actionText} numberOfLines={2}>
                {t("worker.wallet.actionQr")}
              </Text>
            </Pressable>
            <Pressable style={styles.actionBtn} onPress={() => navigation.navigate("WorkerStatement")}>
              <View style={[styles.actionIconWrap, { backgroundColor: "#EDE9FE" }]}>
                <MaterialCommunityIcons name="file-chart-outline" size={18} color="#6D28D9" />
              </View>
              <Text style={styles.actionText} numberOfLines={2}>
                {t("worker.wallet.actionStatement")}
              </Text>
            </Pressable>
          </View>

          <View style={[styles.formCard, workerShadowSoft]}>
            <Text style={styles.formTitle}>{t("worker.wallet.topUpSectionTitle")}</Text>
            <Text style={styles.topUpBody}>{t("worker.wallet.topUpSectionBody")}</Text>
            <Text style={styles.earningsHint}>{t("worker.wallet.earningsExplain")}</Text>
            <Pressable style={styles.submitBtn} onPress={openTopUp}>
              <Ionicons name="add-circle-outline" size={17} color="#FFFFFF" />
              <Text style={styles.submitText}>{t("worker.wallet.topUpCta")}</Text>
            </Pressable>
          </View>

          <View style={styles.historyHeader}>
            <Text style={styles.historyTitle}>{t("worker.wallet.historyTitle")}</Text>
            <Pressable hitSlop={8} onPress={() => navigation.navigate("WorkerStatement")}>
              <Text style={styles.historyLink}>{t("worker.common.seeAll")}</Text>
            </Pressable>
          </View>

          {displayHistory.length === 0 ? (
            <View style={[styles.emptyHistory, workerShadowSoft]}>
              <MaterialCommunityIcons name="receipt-text-outline" size={32} color={C.textSubtle} />
              <Text style={styles.emptyHistoryText}>{t("worker.wallet.historyEmpty")}</Text>
            </View>
          ) : (
            <View style={[styles.historyList, workerShadowSoft]}>
              {displayHistory.map((tx, idx) => {
                const meta =
                  tx.rowKind === "earning" ||
                  tx.rowKind === "topup" ||
                  tx.rowKind === "withdraw" ||
                  tx.rowKind === "adjustment"
                    ? txMeta[tx.rowKind]
                    : txMeta.other;
                return (
                  <View
                    key={tx.id}
                    style={[styles.historyItem, idx < displayHistory.length - 1 && styles.historyItemDivider]}
                  >
                    <View style={[styles.historyIconWrap, { backgroundColor: meta.bg }]}>
                      <MaterialCommunityIcons name={meta.icon} size={18} color={meta.color} />
                    </View>
                    <View style={styles.historyItemMain}>
                      <Text style={styles.historyItemTitle} numberOfLines={2}>
                        {tx.title}
                      </Text>
                      <Text style={styles.historyItemTime} numberOfLines={2}>
                        {tx.timeLine}
                      </Text>
                    </View>
                    <Text style={[styles.historyAmount, { color: tx.sign === "+" ? "#166534" : "#B91C1C" }]}>
                      {tx.sign}
                      {formatVnd(tx.amountAbs)}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },

  scrollContent: {
    flexGrow: 1,
  },

  heroSection: {
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    overflow: "hidden",
    position: "relative",
    paddingBottom: 22,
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
  heroInner: {
    paddingHorizontal: 20,
    zIndex: 1,
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  heroSubtitle: {
    color: "rgba(255,255,255,0.88)",
    fontSize: 13,
    fontWeight: "600",
    marginTop: 6,
    marginBottom: 18,
  },

  body: {
    paddingHorizontal: 16,
    paddingTop: 22,
    gap: 20,
  },

  balanceCard: {
    backgroundColor: "#0B5C55",
    borderRadius: workerRadius.xl,
    padding: 18,
    gap: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.2)",
  },
  balanceTopRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  balanceTextCol: { flex: 1, minWidth: 0 },
  balanceIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.26)",
  },
  balanceLabel: { color: "rgba(255,255,255,0.82)", fontSize: 12, fontWeight: "700" },
  balanceValue: {
    color: "#FFFFFF",
    fontSize: 24,
    fontWeight: "900",
    letterSpacing: -0.5,
    marginTop: 4,
  },
  balanceEyeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  balancePendingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: 12,
  },
  balancePendingText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },

  actionRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    paddingVertical: 16,
    paddingHorizontal: 12,
    ...workerShadowSoft,
  },
  actionBtn: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    gap: 8,
  },
  actionIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  actionText: { color: C.text, fontSize: 11, fontWeight: "700", textAlign: "center" },

  formCard: {
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    padding: 18,
  },
  formTitle: {
    color: C.text,
    fontSize: 15,
    fontWeight: "800",
    marginBottom: 10,
  },
  topUpBody: {
    color: C.textMuted,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "600",
  },
  earningsHint: {
    marginTop: 10,
    color: C.primary,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "700",
  },

  submitBtn: {
    marginTop: 14,
    height: 48,
    borderRadius: 14,
    backgroundColor: C.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  submitText: { color: "#FFFFFF", fontSize: 14, fontWeight: "800" },

  historyHeader: {
    marginTop: 4,
    marginBottom: 4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  historyTitle: { color: C.text, fontSize: 15, fontWeight: "800" },
  historyLink: { color: C.primary, fontSize: 12, fontWeight: "800" },

  emptyHistory: {
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    paddingVertical: 28,
    paddingHorizontal: 16,
    alignItems: "center",
    gap: 10,
  },
  emptyHistoryText: { color: C.textMuted, fontSize: 13, fontWeight: "700", textAlign: "center" },

  historyList: {
    backgroundColor: C.surface,
    borderRadius: workerRadius.lg,
    overflow: "hidden",
  },
  historyItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  historyItemMain: {
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  historyItemDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.divider,
  },
  historyIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  historyItemTitle: { color: C.text, fontSize: 13, fontWeight: "700" },
  historyItemTime: { color: C.textMuted, fontSize: 11, fontWeight: "600", marginTop: 2 },
  historyAmount: { fontSize: 13, fontWeight: "900", flexShrink: 0, alignSelf: "flex-start", marginTop: 2 },
});
