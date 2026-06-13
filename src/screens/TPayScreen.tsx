import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useNavigation, useRoute, RouteProp, useFocusEffect } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { WalletTransaction } from "../lib/supabaseService";
import { getCustomerWalletSummary, listCustomerWalletTransactions } from "../lib/supabaseService";
import type { AccountStackParamList } from "../navigation/accountStackTypes";
import { useLocale } from "../contexts/LocaleContext";
import { useUser } from "../contexts/UserContext";
import { castnowCustomer } from "../theme/customerTheme";

const C = {
  bg: castnowCustomer.card,
  canvas: castnowCustomer.canvas,
  orange: castnowCustomer.orange,
  orangeDeep: castnowCustomer.orangeDeep,
  green: castnowCustomer.greenBtn,
  greenDeep: "#0F766E",
  text: castnowCustomer.text,
  muted: castnowCustomer.textMuted,
  tabInactiveBg: "#E2E8F0",
  line: "#E2E8F0",
  debit: "#D92D20",
};

type TabKey = "account" | "cards" | "history";

const CREDIT_TYPES = new Set(["topup", "booking_income", "refund", "adjustment"]);

function formatVnd(n: number): string {
  return new Intl.NumberFormat("vi-VN").format(Math.max(0, Math.round(n))) + " đ";
}

function avatarInitial(displayName: string | undefined): string {
  const t = (displayName ?? "").trim();
  if (!t) return "?";
  return t.charAt(0).toLocaleUpperCase("vi-VN");
}

function signedMoneyParts(tx: WalletTransaction): { sign: "+" | "−"; amount: number; positive: boolean } {
  const net = typeof tx.netAmount === "number" ? tx.netAmount : tx.amount - (tx.feeAmount ?? 0);
  const isCredit = CREDIT_TYPES.has(tx.txType);
  const signed = isCredit ? Math.abs(net) : -Math.abs(net);
  return {
    sign: signed >= 0 ? "+" : "−",
    amount: Math.abs(signed),
    positive: signed >= 0,
  };
}

export default function TPayScreen() {
  const { t } = useLocale();
  const navigation = useNavigation<NativeStackNavigationProp<AccountStackParamList>>();
  const route = useRoute<RouteProp<AccountStackParamList, "TPay">>();
  const { user } = useUser();

  const tabs: { key: TabKey; label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap }[] = [
    { key: "account", label: t("wallet.tabAccount"), icon: "wallet-outline" },
    { key: "cards", label: t("wallet.tabCards"), icon: "credit-card-outline" },
    { key: "history", label: t("wallet.tabHistory"), icon: "text-box-outline" },
  ];

  const txTypeLabel = (txType: string) => {
    const map: Record<string, string> = {
      topup: t("wallet.tx.topup"),
      booking_payment: t("wallet.tx.bookingPayment"),
      booking_income: t("wallet.tx.bookingIncome"),
      withdrawal: t("wallet.tx.withdrawal"),
      refund: t("wallet.tx.refund"),
      adjustment: t("wallet.tx.adjustment"),
    };
    return map[txType] ?? txType.replace(/_/g, " ");
  };

  const statusLabel = (status: string) => {
    const map: Record<string, string> = {
      succeeded: t("wallet.status.succeeded"),
      pending: t("wallet.status.pending"),
      processing: t("wallet.status.pending"),
      failed: t("wallet.status.failed"),
      cancelled: t("wallet.status.cancelled"),
    };
    return map[status] ?? status;
  };

  const initialTab = route.params?.initialTab ?? "account";
  const [tab, setTab] = useState<TabKey>(initialTab);
  const [summary, setSummary] = useState({ availableBalance: 0, pendingBalance: 0, currency: "VND" });
  const [txs, setTxs] = useState<WalletTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      const tabNav = navigation.getParent();
      if (!tabNav) return;
      tabNav.setOptions({ tabBarStyle: { display: "none" } });
      return () => tabNav.setOptions({ tabBarStyle: undefined });
    }, [navigation]),
  );

  useEffect(() => {
    if (route.params?.initialTab) {
      setTab(route.params.initialTab);
    }
  }, [route.params?.initialTab]);

  const uid = user?.authUid ?? "";
  const walletAvatarUri = user?.avatarUri?.trim() || "";

  const load = useCallback(async () => {
    if (!uid) return;
    const [s, list] = await Promise.all([getCustomerWalletSummary(uid), listCustomerWalletTransactions(uid, 100)]);
    setSummary({
      availableBalance: s.availableBalance,
      pendingBalance: s.pendingBalance,
      currency: s.currency,
    });
    setTxs(list);
  }, [uid]);

  useFocusEffect(
    useCallback(() => {
      if (!uid) {
        setLoading(false);
        return;
      }
      let cancelled = false;
      setLoading(true);
      load()
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
      return () => {
        cancelled = true;
      };
    }, [uid, load]),
  );

  const onRefresh = useCallback(async () => {
    if (!uid) return;
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  }, [uid, load]);

  const comingSoon = (title: string) => {
    Alert.alert(title, t("wallet.comingSoonMsg"));
  };

  const openTopUp = () => {
    navigation.navigate("TPayTopUp", { availableBalance: summary.availableBalance });
  };

  if (!uid) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.headerRow}>
          <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={styles.headerIconBtn}>
            <Ionicons name="chevron-back" size={26} color={C.text} />
          </Pressable>
          <Text style={styles.headerTitle}>{t("wallet.title")}</Text>
          <View style={styles.headerIconBtn} />
        </View>
        <View style={styles.centerEmpty}>
          <Text style={styles.emptyTitle}>{t("wallet.needLoginTitle")}</Text>
          <Text style={styles.emptySub}>{t("wallet.needLoginSub")}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.headerRow}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={styles.headerIconBtn}>
          <Ionicons name="chevron-back" size={26} color={C.text} />
        </Pressable>
        <Text style={styles.headerTitle}>{t("wallet.title")}</Text>
        <View style={styles.headerIconBtn} />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabRow}
        style={styles.tabScroll}
      >
        {tabs.map((tabItem) => {
          const active = tab === tabItem.key;
          return (
            <Pressable
              key={tabItem.key}
              onPress={() => setTab(tabItem.key)}
              style={[styles.tabPill, active ? styles.tabPillActive : styles.tabPillInactive]}
            >
              <MaterialCommunityIcons
                name={tabItem.icon}
                size={18}
                color={active ? "#FFFFFF" : C.muted}
                style={styles.tabIcon}
              />
              <Text style={[styles.tabLabel, active && styles.tabLabelActive]} numberOfLines={1}>
                {tabItem.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={C.orange} />
        </View>
      ) : (
        <ScrollView
          style={styles.body}
          contentContainerStyle={styles.bodyContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.orange} />}
          showsVerticalScrollIndicator={false}
        >
          {tab === "account" ? (
            <>
              <View style={styles.balanceCard}>
                <View style={styles.balanceTop}>
                  <View style={styles.balanceLeft}>
                    <View style={styles.personIconWrap}>
                      <MaterialCommunityIcons name="account-circle" size={22} color={C.green} />
                    </View>
                    <View>
                      <Text style={styles.balanceCaption}>{t("wallet.balanceCaption")}</Text>
                      <Text style={styles.balanceAmount}>{formatVnd(summary.availableBalance)}</Text>
                    </View>
                  </View>
                  <View style={styles.brandCircle}>
                    {walletAvatarUri ? (
                      <Image source={{ uri: walletAvatarUri }} style={styles.brandAvatar} resizeMode="cover" />
                    ) : (
                      <Text style={styles.brandMark}>{avatarInitial(user?.displayName)}</Text>
                    )}
                  </View>
                </View>
                <View style={styles.cardDivider} />
                <Pressable style={styles.actionRow} onPress={openTopUp}>
                  <Text style={styles.actionLink}>{t("wallet.topUp")}</Text>
                  <Ionicons name="chevron-forward" size={18} color={C.green} />
                </Pressable>
              </View>

              <View style={[styles.balanceCard, styles.cardSecond]}>
                <View style={styles.balanceTop}>
                  <View style={styles.flex1}>
                    <Text style={styles.cardBoldTitle}>{t("wallet.cardTitle")}</Text>
                    <Text style={styles.cardDesc}>{t("wallet.cardDesc")}</Text>
                  </View>
                  <View style={styles.visaStripe}>
                    <Text style={styles.visaTxt}>VISA</Text>
                  </View>
                </View>
                <View style={styles.cardDivider} />
                <Pressable style={styles.actionRow} onPress={() => comingSoon(t("wallet.addCard"))}>
                  <Text style={styles.actionLink}>{t("wallet.addCard")}</Text>
                  <Ionicons name="chevron-forward" size={18} color={C.green} />
                </Pressable>
              </View>
            </>
          ) : null}

          {tab === "cards" ? (
            <View style={styles.emptyPanel}>
              <MaterialCommunityIcons name="credit-card-off-outline" size={72} color="#D1D5DB" />
              <Text style={styles.emptyTitle}>{t("wallet.noCardsTitle")}</Text>
              <Text style={styles.emptySub}>{t("wallet.noCardsSub")}</Text>
            </View>
          ) : null}

          {tab === "history" ? (
            txs.length === 0 ? (
              <View style={styles.emptyPanel}>
                <View style={styles.walletIllustr}>
                  <Text style={styles.emojiBig} allowFontScaling={false}>
                    👛
                  </Text>
                  <Text style={styles.fly}>˙˙</Text>
                </View>
                <Text style={styles.emptyTitle}>{t("wallet.historyEmptyTitle")}</Text>
                <Text style={styles.emptySub}>{t("wallet.historyEmptySub")}</Text>
              </View>
            ) : (
              <View style={styles.txCard}>
                {txs.map((tx, idx) => {
                  const { sign, amount, positive } = signedMoneyParts(tx);
                  return (
                    <View key={tx.id}>
                      {idx > 0 ? <View style={styles.cardDividerLight} /> : null}
                      <View style={styles.txRow}>
                        <View style={styles.flex1}>
                          <Text style={styles.txTitle}>{txTypeLabel(tx.txType)}</Text>
                          <Text style={styles.txMeta}>
                            {new Date(tx.createdAt).toLocaleString("vi-VN", {
                              day: "2-digit",
                              month: "2-digit",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </Text>
                          {tx.note ? (
                            <Text style={styles.txNote} numberOfLines={2}>
                              {tx.note}
                            </Text>
                          ) : null}
                          <View style={[styles.statusPill, statusPillStyle(tx.status)]}>
                            <Text style={styles.statusTxt}>{statusLabel(tx.status)}</Text>
                          </View>
                        </View>
                        <Text style={[styles.txMoney, positive ? styles.txMoneyIn : styles.txMoneyOut]}>
                          {sign}
                          {formatVnd(amount)}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            )
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function statusPillStyle(status: string) {
  if (status === "succeeded") return { backgroundColor: "#E8F8EE" };
  if (status === "failed" || status === "cancelled") return { backgroundColor: "#FDECEC" };
  return { backgroundColor: castnowCustomer.primarySoft };
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 6,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.line,
  },
  headerIconBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, textAlign: "center", fontSize: 18, fontWeight: "800", color: C.text },
  tabScroll: { flexGrow: 0, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  tabRow: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
    flexDirection: "row",
    alignItems: "center",
  },
  tabPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 22,
    ...Platform.select({
      ios: { shadowColor: "#000", shadowOpacity: 0.04, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
      android: { elevation: 1 },
    }),
  },
  tabPillActive: { backgroundColor: C.orange },
  tabPillInactive: { backgroundColor: C.tabInactiveBg },
  tabIcon: { marginRight: 6 },
  tabLabel: { fontSize: 13, fontWeight: "700", color: C.text, maxWidth: 120 },
  tabLabelActive: { color: "#FFFFFF" },
  body: { flex: 1 },
  bodyContent: { padding: 16, paddingBottom: 40 },
  loadingBox: { flex: 1, alignItems: "center", justifyContent: "center" },
  balanceCard: {
    backgroundColor: C.bg,
    borderRadius: 16,
    padding: 16,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOpacity: 0.08,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 6 },
      },
      android: { elevation: 4 },
    }),
  },
  cardSecond: { marginTop: 14 },
  balanceTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" },
  balanceLeft: { flexDirection: "row", alignItems: "flex-start", gap: 10, flex: 1 },
  personIconWrap: { marginTop: 2 },
  balanceCaption: { fontSize: 14, color: C.muted, fontWeight: "600" },
  balanceAmount: { fontSize: 28, fontWeight: "800", color: C.orange, marginTop: 4, letterSpacing: -0.5 },
  brandCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.orange,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  brandAvatar: { width: 40, height: 40, borderRadius: 20 },
  brandMark: { color: "#FFF", fontWeight: "900", fontSize: 18 },
  cardDivider: { height: StyleSheet.hairlineWidth, backgroundColor: C.line, marginVertical: 14 },
  cardDividerLight: { height: StyleSheet.hairlineWidth, backgroundColor: C.line, marginVertical: 10 },
  actionRow: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 4 },
  actionDisabled: { opacity: 0.65 },
  actionLink: { fontSize: 15, fontWeight: "800", color: C.green },
  cardBoldTitle: { fontSize: 17, fontWeight: "800", color: C.text },
  cardDesc: { fontSize: 14, color: C.muted, marginTop: 6, lineHeight: 20 },
  visaStripe: {
    backgroundColor: C.orange,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    alignSelf: "flex-start",
  },
  visaTxt: { color: "#FFF", fontWeight: "900", fontSize: 12, letterSpacing: 1 },
  flex1: { flex: 1 },
  emptyPanel: { alignItems: "center", paddingTop: 48, paddingHorizontal: 24 },
  walletIllustr: { marginBottom: 20, position: "relative" },
  emojiBig: { fontSize: 88, textAlign: "center" },
  fly: { position: "absolute", right: -8, top: 8, color: C.muted, fontSize: 12 },
  emptyTitle: { fontSize: 18, fontWeight: "800", color: C.text, textAlign: "center" },
  emptySub: { fontSize: 15, color: C.muted, textAlign: "center", lineHeight: 22, marginTop: 10 },
  centerEmpty: { flex: 1, justifyContent: "center", padding: 24 },
  txCard: {
    backgroundColor: C.bg,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 8,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOpacity: 0.06,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 4 },
      },
      android: { elevation: 3 },
    }),
  },
  txRow: { flexDirection: "row", alignItems: "flex-start", paddingVertical: 12 },
  txTitle: { fontSize: 16, fontWeight: "800", color: C.text },
  txMeta: { fontSize: 13, color: C.muted, marginTop: 4 },
  txNote: { fontSize: 12, color: C.muted, marginTop: 6, fontStyle: "italic" },
  statusPill: { alignSelf: "flex-start", marginTop: 8, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  statusTxt: { fontSize: 11, fontWeight: "800", color: C.text },
  txMoney: { fontSize: 16, fontWeight: "800", marginLeft: 12, maxWidth: "42%" as const, textAlign: "right" },
  txMoneyIn: { color: C.greenDeep },
  txMoneyOut: { color: C.debit },
});
