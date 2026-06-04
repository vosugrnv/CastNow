import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  CPOINTS_VND_PER_BASE_POINT,
  LOYALTY_EARN_MULTIPLIER,
  LOYALTY_TIER_THRESHOLDS,
} from "../lib/cPoints";
import { useLocale } from "../contexts/LocaleContext";
import type { AccountStackParamList } from "../navigation/accountStackTypes";
import { castnowCustomer } from "../theme/customerTheme";

const C = {
  canvas: castnowCustomer.canvas,
  card: castnowCustomer.card,
  text: castnowCustomer.text,
  muted: castnowCustomer.textMuted,
  accent: castnowCustomer.orangeDeep,
  line: "#E2E8F0",
};

function formatVnd(n: number): string {
  return new Intl.NumberFormat("vi-VN").format(n) + " đ";
}

export default function CPointsHowToScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AccountStackParamList>>();
  const { t } = useLocale();

  const tiers = [
    { key: "member" as const, label: t("member.tierMember"), threshold: LOYALTY_TIER_THRESHOLDS.member },
    { key: "silver" as const, label: t("member.tierSilver"), threshold: LOYALTY_TIER_THRESHOLDS.silver },
    { key: "gold" as const, label: t("member.tierGold"), threshold: LOYALTY_TIER_THRESHOLDS.gold },
    {
      key: "platinum" as const,
      label: t("member.tierPlatinum"),
      threshold: LOYALTY_TIER_THRESHOLDS.platinum,
    },
  ];

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()} activeOpacity={0.8}>
          <Ionicons name="arrow-back" size={24} color={C.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t("member.howToTitle")}</Text>
        <View style={styles.headerRight} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.heroCard}>
          <MaterialCommunityIcons name="medal-outline" size={36} color="#C9A227" />
          <Text style={styles.heroTitle}>{t("member.howToHeroTitle")}</Text>
          <Text style={styles.heroBody}>{t("member.howToHeroBody")}</Text>
        </View>

        <Text style={styles.sectionTitle}>{t("member.howToEarnTitle")}</Text>
        <View style={styles.card}>
          <Bullet text={t("member.howToEarn1", { amount: formatVnd(CPOINTS_VND_PER_BASE_POINT) })} />
          <Bullet text={t("member.howToEarn2")} />
          <Bullet text={t("member.howToEarn3")} />
        </View>

        <Text style={styles.sectionTitle}>{t("member.howToTierTitle")}</Text>
        <View style={styles.card}>
          {tiers.map((row, i) => (
            <View key={row.key} style={[styles.tierRow, i > 0 && styles.tierRowBorder]}>
              <Text style={styles.tierName}>{row.label}</Text>
              <Text style={styles.tierMeta}>
                {row.threshold === 0
                  ? t("member.howToTierFromZero")
                  : t("member.howToTierFromPoints", { points: row.threshold })}
              </Text>
              <Text style={styles.tierMult}>
                {t("member.howToTierMult", {
                  mult: String(LOYALTY_EARN_MULTIPLIER[row.key]).replace(".", ","),
                })}
              </Text>
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>{t("member.howToNoteTitle")}</Text>
        <View style={styles.card}>
          <Bullet text={t("member.howToNote1")} />
          <Bullet text={t("member.howToNote2")} />
          <Bullet text={t("member.howToNote3")} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Bullet({ text }: { text: string }) {
  return (
    <View style={styles.bulletRow}>
      <View style={styles.bulletDot} />
      <Text style={styles.bulletText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.canvas },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 10,
    backgroundColor: C.card,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.line,
  },
  backBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, textAlign: "center", fontSize: 17, fontWeight: "700", color: C.text },
  headerRight: { width: 44 },
  scroll: { padding: 18, paddingBottom: 40, gap: 4 },
  heroCard: {
    backgroundColor: "#EEF2FF",
    borderRadius: 16,
    padding: 18,
    alignItems: "center",
    marginBottom: 8,
    gap: 8,
  },
  heroTitle: { fontSize: 17, fontWeight: "800", color: C.text, textAlign: "center" },
  heroBody: { fontSize: 14, lineHeight: 20, color: C.muted, textAlign: "center" },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: C.text,
    marginTop: 16,
    marginBottom: 8,
  },
  card: {
    backgroundColor: C.card,
    borderRadius: 14,
    padding: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.line,
  },
  bulletRow: { flexDirection: "row", gap: 10, marginBottom: 12 },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: C.accent,
    marginTop: 7,
  },
  bulletText: { flex: 1, fontSize: 14, lineHeight: 21, color: "#48484A" },
  tierRow: { paddingVertical: 10 },
  tierRowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.line,
  },
  tierName: { fontSize: 15, fontWeight: "700", color: C.text },
  tierMeta: { fontSize: 13, color: C.muted, marginTop: 2 },
  tierMult: { fontSize: 14, fontWeight: "600", color: C.accent, marginTop: 4 },
});
