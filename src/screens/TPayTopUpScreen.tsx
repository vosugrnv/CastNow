import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import {
  useNavigation,
  useRoute,
  useFocusEffect,
  type NavigationProp,
  type ParamListBase,
} from "@react-navigation/native";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useCustomerNotificationFeed } from "../contexts/CustomerNotificationFeedContext";
import { useLocale } from "../contexts/LocaleContext";
import { useUser } from "../contexts/UserContext";
import { formatMinAmountVnd, isValidMinAmountVnd } from "../constants/minAmountVnd";
import { payosConfigured } from "../lib/payos/payosApi";
import { runPayOsWalletTopUp } from "../lib/payos/payosTopUpFlow";
import { getCustomerWalletSummary } from "../lib/supabaseService";
import type { AccountStackParamList } from "../navigation/accountStackTypes";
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
  line: "#E2E8F0",
};

type MethodKey = "payos" | "momo" | "zalopay" | "bank";

type MethodMeta = {
  key: MethodKey;
  title: string;
  subtitle: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
};

function formatVnd(n: number): string {
  return new Intl.NumberFormat("vi-VN").format(Math.max(0, Math.round(n))) + " đ";
}

/** Chỉ số nguyên dương; bỏ mọi ký tự không phải số */
function parseAmountDigits(raw: string): number | null {
  const d = raw.replace(/\D/g, "");
  if (!d) return null;
  const n = Number(d);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n);
}

export default function TPayTopUpScreen() {
  const { t } = useLocale();
  const { refreshRemote: refreshNotificationFeed } = useCustomerNotificationFeed();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const route = useRoute();
  const { user } = useUser();
  const uid = user?.authUid ?? "";

  const paymentMethods: MethodMeta[] = [
    { key: "payos", title: "PayOS", subtitle: t("wallet.topUpScreen.method.payosSub"), icon: "credit-card-wireless-outline" },
    { key: "momo", title: "MoMo", subtitle: t("wallet.topUpScreen.method.momoSub"), icon: "wallet-outline" },
    { key: "zalopay", title: "ZaloPay", subtitle: t("wallet.topUpScreen.method.zalopaySub"), icon: "qrcode-scan" },
    { key: "bank", title: t("wallet.topUpScreen.method.bank"), subtitle: t("wallet.topUpScreen.method.bankSub"), icon: "bank-outline" },
  ];

  const initialTopUpBalance = (route.params as { availableBalance?: number } | undefined)?.availableBalance;
  const [remaining, setRemaining] = useState(initialTopUpBalance ?? 0);
  const [amountText, setAmountText] = useState("");
  const [method, setMethod] = useState<MethodKey | null>(() => (payosConfigured() ? "payos" : null));
  const [busy, setBusy] = useState(false);

  const refreshBalance = useCallback(async () => {
    if (!uid) return;
    try {
      const s = await getCustomerWalletSummary(uid);
      setRemaining(s.availableBalance);
    } catch {
      /* ignore */
    }
  }, [uid]);

  useFocusEffect(
    useCallback(() => {
      const tabNav = navigation.getParent();
      if (!tabNav || typeof (tabNav as { setOptions?: unknown }).setOptions !== "function") return;
      try {
        (tabNav as { setOptions: (o: { tabBarStyle?: unknown }) => void }).setOptions({ tabBarStyle: { display: "none" } });
      } catch {
        /* tab bar có thể không tồn tại (vd. stack đối tác) */
      }
      return () => {
        try {
          (tabNav as { setOptions: (o: { tabBarStyle?: unknown }) => void }).setOptions({ tabBarStyle: undefined });
        } catch {
          /* ignore */
        }
      };
    }, [navigation]),
  );

  useFocusEffect(
    useCallback(() => {
      void refreshBalance();
    }, [refreshBalance]),
  );

  const amountVnd = parseAmountDigits(amountText);
  const payosReady = payosConfigured();
  const methodEnabled = (k: MethodKey) => k === "payos" && payosReady;

  const canSubmit =
    Boolean(uid) &&
    amountVnd !== null &&
    isValidMinAmountVnd(amountVnd) &&
    method !== null &&
    methodEnabled(method);

  const onChangeAmount = (raw: string) => {
    const digits = raw.replace(/\D/g, "");
    setAmountText(digits ? Number(digits).toLocaleString("vi-VN") : "");
  };

  const showInfo = () => {
    Alert.alert(t("wallet.topUpScreen.infoTitle"), t("wallet.topUpScreen.infoBody"));
  };

  const comingSoon = (name: string) => {
    Alert.alert(name, t("wallet.topUpScreen.methodSoon"));
  };

  const handleMethodPress = (k: MethodKey) => {
    if (!methodEnabled(k)) {
      if (k === "payos" && !payosReady) {
        Alert.alert(
          t("wallet.topUpScreen.payosNotConfiguredTitle"),
          t("wallet.topUpScreen.payosNotConfiguredMsg"),
        );
      } else {
        comingSoon(paymentMethods.find((m) => m.key === k)?.title ?? "");
      }
      return;
    }
    setMethod(k);
  };

  const submit = async () => {
    if (!canSubmit || !uid || amountVnd === null || method !== "payos") return;
    setBusy(true);
    try {
      const r = await runPayOsWalletTopUp(uid, amountVnd);
      await refreshBalance();
      await refreshNotificationFeed();
      const code = String(r.orderCode);
      if (r.credited) {
        Alert.alert(t("wallet.topUpScreen.successTitle"), t("wallet.topUpScreen.successMsg", { amount: formatVnd(amountVnd), code }), [
          { text: t("common.close"), onPress: () => navigation.goBack() },
        ]);
      } else if (r.detectedPaid) {
        Alert.alert(t("wallet.topUpScreen.payosPaidTitle"), t("wallet.topUpScreen.payosPaidMsg", { code }));
      } else {
        Alert.alert(t("wallet.topUpScreen.incompleteTitle"), t("wallet.topUpScreen.incompleteMsg", { code }));
      }
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e);
      Alert.alert(t("wallet.topUpScreen.errorTitle"), m);
    } finally {
      setBusy(false);
    }
  };

  if (!uid) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.headerRow}>
          <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={styles.headerIconBtn}>
            <Ionicons name="chevron-back" size={26} color={C.text} />
          </Pressable>
          <Text style={styles.headerTitle}>{t("wallet.topUpScreen.title")}</Text>
          <View style={styles.headerIconBtn} />
        </View>
        <View style={styles.centerMsg}>
          <Text style={styles.centerTitle}>{t("wallet.topUpScreen.needLoginTitle")}</Text>
          <Text style={styles.centerSub}>{t("wallet.topUpScreen.needLoginSub")}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <KeyboardAvoidingView
        style={styles.flex1}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 24}
      >
        <View style={styles.headerRow}>
          <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={styles.headerIconBtn}>
            <Ionicons name="chevron-back" size={26} color={C.text} />
          </Pressable>
          <Text style={styles.headerTitle}>{t("wallet.topUpScreen.title")}</Text>
          <Pressable onPress={showInfo} hitSlop={12} style={styles.headerIconBtn}>
            <Ionicons name="information-circle-outline" size={26} color={C.muted} />
          </Pressable>
        </View>

        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <View style={styles.balanceRow}>
              <View style={styles.brandCircle}>
                <Text style={styles.brandMark}>t</Text>
              </View>
              <View style={styles.flex1}>
                <Text style={styles.captionMuted}>{t("wallet.topUpScreen.remaining")}</Text>
                <Text style={styles.balanceAmt}>{formatVnd(remaining)}</Text>
              </View>
            </View>

            <Text style={styles.fieldLabel}>{t("wallet.topUpScreen.amountLabel")}</Text>
            <TextInput
              value={amountText}
              onChangeText={onChangeAmount}
              placeholder={t("wallet.topUpScreen.amountPlaceholder")}
              placeholderTextColor={C.muted}
              keyboardType={Platform.OS === "ios" ? "number-pad" : "numeric"}
              style={styles.amountInput}
            />
            <Text style={styles.hint}>
              {t("wallet.topUpScreen.minHint", { amount: formatMinAmountVnd() })}
            </Text>

            <Text style={[styles.fieldLabel, styles.methodsHeading]}>{t("wallet.topUpScreen.methods")}</Text>
            {paymentMethods.map((m) => {
              const sel = method === m.key && methodEnabled(m.key);
              const enabled = methodEnabled(m.key);
              const dim = !enabled;
              return (
                <Pressable
                  key={m.key}
                  onPress={() => handleMethodPress(m.key)}
                  style={[styles.methodRow, sel && styles.methodRowSelected, dim && styles.methodRowDisabled]}
                >
                  <MaterialCommunityIcons name={m.icon} size={28} color={enabled ? C.orange : C.muted} style={styles.methodIcon} />
                  <View style={styles.flex1}>
                    <Text style={[styles.methodTitle, dim && styles.textDim]}>{m.title}</Text>
                    <Text style={styles.methodSub}>
                      {!enabled && m.key === "payos"
                        ? t("wallet.topUpScreen.payosDisabledHint")
                        : !enabled && m.key !== "payos"
                          ? t("wallet.topUpScreen.comingSoonBadge")
                          : m.subtitle}
                    </Text>
                  </View>
                  <View style={[styles.radioOuter, sel && styles.radioOuterOn]}>
                    {sel ? <View style={styles.radioInner} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
            onPress={() => void submit()}
            disabled={!canSubmit || busy}
            style={[styles.cta, (!canSubmit || busy) && styles.ctaDisabled]}
          >
            {busy ? <ActivityIndicator color="#FFF" /> : <Text style={styles.ctaTxt}>{t("wallet.topUpScreen.submit")}</Text>}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.canvas },
  flex1: { flex: 1 },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 6,
    paddingVertical: 10,
    backgroundColor: C.bg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.line,
  },
  headerIconBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, textAlign: "center", fontSize: 17, fontWeight: "800", color: C.text },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 24 },
  card: {
    backgroundColor: C.bg,
    borderRadius: 16,
    padding: 18,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOpacity: 0.06,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 4 },
      },
      android: { elevation: 2 },
    }),
  },
  balanceRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 22 },
  brandCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: C.orange,
    alignItems: "center",
    justifyContent: "center",
  },
  brandMark: { color: "#FFF", fontWeight: "900", fontSize: 20 },
  captionMuted: { fontSize: 14, color: C.muted, fontWeight: "600" },
  balanceAmt: { fontSize: 26, fontWeight: "800", color: C.orange, marginTop: 4, letterSpacing: -0.4 },
  fieldLabel: { fontSize: 15, fontWeight: "700", color: C.text },
  methodsHeading: { marginTop: 22, marginBottom: 10 },
  amountInput: {
    marginTop: 10,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.line,
    paddingHorizontal: 16,
    paddingVertical: Platform.OS === "ios" ? 16 : 14,
    fontSize: 20,
    fontWeight: "700",
    color: C.text,
    textAlign: "center",
  },
  hint: { fontSize: 13, color: C.muted, marginTop: 8 },
  methodRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: C.line,
    marginBottom: 10,
  },
  methodRowSelected: {
    borderColor: C.orange,
    backgroundColor: "#FFF8F2",
  },
  methodRowDisabled: {
    opacity: 0.72,
    backgroundColor: "#FAFAFA",
  },
  methodIcon: { marginRight: 12 },
  methodTitle: { fontSize: 16, fontWeight: "800", color: C.text },
  methodSub: { fontSize: 13, color: C.muted, marginTop: 3, lineHeight: 18 },
  textDim: { color: C.muted },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: C.line,
    alignItems: "center",
    justifyContent: "center",
  },
  radioOuterOn: { borderColor: C.orange },
  radioInner: { width: 12, height: 12, borderRadius: 6, backgroundColor: C.orange },
  footer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingBottom: Platform.OS === "ios" ? 20 : 12,
    backgroundColor: C.bg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.line,
  },
  cta: {
    backgroundColor: C.orange,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaDisabled: { backgroundColor: "#D1D5DB" },
  ctaTxt: { fontSize: 17, fontWeight: "900", color: "#FFF" },
  centerMsg: { flex: 1, justifyContent: "center", alignItems: "center", padding: 28 },
  centerTitle: { fontSize: 18, fontWeight: "800", color: C.text },
  centerSub: { marginTop: 8, fontSize: 15, color: C.muted, textAlign: "center" },
});
