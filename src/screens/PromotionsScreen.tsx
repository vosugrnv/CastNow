import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { isSupabaseConfigured } from "../lib/supabase";
import { listActivePromotions, type AppPromotionRow } from "../lib/supabaseService";
import { useLocale } from "../contexts/LocaleContext";
import type { AccountStackParamList } from "../navigation/accountStackTypes";

const C = {
  bg: "#F2F2F7",
  card: "#FFFFFF",
  text: "#1C1C1E",
  muted: "#8E8E93",
  teal: "#0D9488",
  line: "#E5E5EA",
};

function formatValidUntil(iso: string | undefined, unlimitedLabel: string): string {
  if (!iso) return unlimitedLabel;
  try {
    const d = new Date(iso);
    return d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
  } catch {
    return "";
  }
}

export default function PromotionsScreen() {
  const { t } = useLocale();
  const localFallback: AppPromotionRow[] = [
    {
      id: "local-1",
      title: t("misc.promotionsFallbackTitle"),
      description: t("misc.promotionsFallbackDesc"),
      promoKind: "deal",
      discountLabel: "New",
      sortOrder: 0,
    },
  ];
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<AccountStackParamList>>();
  const [rows, setRows] = useState<AppPromotionRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setRows(localFallback);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await listActivePromotions();
      setRows(data.length ? data : localFallback);
    } catch {
      setRows(localFallback);
    } finally {
      setLoading(false);
    }
  }, [localFallback]);

  useFocusEffect(
    useCallback(() => {
      void load();
      const tabNav = navigation.getParent();
      if (!tabNav) return;
      tabNav.setOptions({ tabBarStyle: { display: "none" } });
      return () => tabNav.setOptions({ tabBarStyle: undefined });
    }, [load, navigation]),
  );

  return (
    <SafeAreaView style={[styles.safe, { paddingTop: insets.top }]} edges={["left", "right"]}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={26} color={C.text} />
        </Pressable>
        <Text style={styles.title}>{t("misc.promotionsTitle")}</Text>
        <View style={styles.backBtn} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={C.teal} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {rows.map((item) => (
            <View key={item.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={[styles.badge, item.promoKind === "coupon" ? styles.badgeCoupon : styles.badgeDeal]}>
                  <Text style={styles.badgeText}>{item.promoKind === "coupon" ? "Mã" : "Deal"}</Text>
                </View>
                {item.discountLabel ? (
                  <View style={styles.discountPill}>
                    <Text style={styles.discountPillText}>{item.discountLabel}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.cardTitle}>{item.title}</Text>
              {item.description ? <Text style={styles.cardBody}>{item.description}</Text> : null}
              <Text style={styles.valid}>Hiệu lực đến: {formatValidUntil(item.validUntil, t("misc.promotionsUnlimited"))}</Text>
              {item.code ? (
                <Pressable
                  style={styles.codeRow}
                  onPress={() =>
                    Alert.alert(t("misc.promotionsTitle"), item.code ?? "", [{ text: t("common.close") }], {
                      cancelable: true,
                    })
                  }
                >
                  <Text style={styles.codeLabel}>Mã</Text>
                  <Text style={styles.codeValue}>{item.code}</Text>
                  <Ionicons name="information-circle-outline" size={20} color={C.teal} />
                </Pressable>
              ) : null}
            </View>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    marginBottom: 8,
  },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  title: { flex: 1, textAlign: "center", fontSize: 17, fontWeight: "700", color: C.text },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  scroll: { padding: 16, paddingBottom: 40 },
  card: {
    backgroundColor: C.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.line,
  },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeDeal: { backgroundColor: "#ECFDF5" },
  badgeCoupon: { backgroundColor: "#EFF6FF" },
  badgeText: { fontSize: 12, fontWeight: "800", color: C.teal },
  discountPill: {
    backgroundColor: "#FFF7ED",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  discountPillText: { fontSize: 12, fontWeight: "800", color: "#C2410C" },
  cardTitle: { fontSize: 17, fontWeight: "800", color: C.text },
  cardBody: { marginTop: 6, fontSize: 14, color: C.muted, lineHeight: 20 },
  valid: { marginTop: 10, fontSize: 12, color: C.muted },
  codeRow: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  codeLabel: { fontSize: 12, fontWeight: "700", color: C.muted },
  codeValue: { flex: 1, fontSize: 16, fontWeight: "800", color: C.text, letterSpacing: 1 },
});
