import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import {
  useFocusEffect,
  useNavigation,
  useRoute,
  type RouteProp,
} from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { LinearGradient } from "expo-linear-gradient";
import React, { useCallback, useMemo, useState } from "react";
import {
  Alert,
  BackHandler,
  Dimensions,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { useCPoints } from "../contexts/CPointsContext";
import { useLocale } from "../contexts/LocaleContext";
import {
  LOYALTY_TIER_ORDER,
  pointsToNextTier,
  tierProgressRatio,
  type LoyaltyTierKey,
} from "../lib/cPoints";
import { isCastNowPartner } from "../lib/partnerAccess";
import { useUser } from "../contexts/UserContext";
import type { AccountStackParamList } from "../navigation/accountStackTypes";
import { castnowCustomer } from "../theme/customerTheme";

const { width: SCREEN_W } = Dimensions.get("window");

const C = {
  orange: castnowCustomer.orange,
  orangeDeep: castnowCustomer.orangeDeep,
  text: castnowCustomer.text,
  muted: castnowCustomer.textMuted,
  greenLink: castnowCustomer.accentTeal,
  tealPlus: castnowCustomer.tealPlus,
  canvas: castnowCustomer.canvas,
  card: castnowCustomer.card,
};

function tierLabelKey(key: LoyaltyTierKey): "tierMember" | "tierSilver" | "tierGold" | "tierPlatinum" {
  const map: Record<LoyaltyTierKey, "tierMember" | "tierSilver" | "tierGold" | "tierPlatinum"> = {
    member: "tierMember",
    silver: "tierSilver",
    gold: "tierGold",
    platinum: "tierPlatinum",
  };
  return map[key];
}

function benefitsForTier(
  tier: LoyaltyTierKey,
  t: (key: string) => string,
): string[] {
  const lines = [t("member.benefitMember1")];
  if (tier === "silver") {
    lines.push(t("member.benefitSilver2"), t("member.benefitSilver3"));
  }
  if (tier === "gold") {
    lines.push(t("member.benefitGold2"), t("member.benefitGold3"));
  }
  if (tier === "platinum") {
    lines.push(t("member.benefitPlatinum2"), t("member.benefitPlatinum3"), t("member.benefitPlatinum4"));
  }
  return lines;
}

export default function MemberInfoScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AccountStackParamList>>();
  const route = useRoute<RouteProp<AccountStackParamList, "MemberInfo">>();
  const entrySource = route.params?.entrySource ?? "account";
  const { t } = useLocale();
  const { user } = useUser();
  const { lifetimeEarned, availableBalance, tier, refresh } = useCPoints();
  const insets = useSafeAreaInsets();

  const [selectedTier, setSelectedTier] = useState<LoyaltyTierKey>(tier);

  const partnerOk = isCastNowPartner(user);

  const handleBack = useCallback(() => {
    if (entrySource === "home") {
      navigation.getParent()?.navigate("Home");
      return;
    }
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate("AccountMain");
    }
  }, [entrySource, navigation]);

  useFocusEffect(
    useCallback(() => {
      if (!partnerOk) {
        Alert.alert(t("member.partnerOnlyTitle"), t("member.partnerOnlyMsg"), [
          { text: t("common.ok"), onPress: handleBack },
        ]);
        return;
      }
      void refresh();
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        handleBack();
        return true;
      });
      return () => sub.remove();
    }, [partnerOk, handleBack, refresh, t]),
  );

  const tierTabs = useMemo(
    () =>
      LOYALTY_TIER_ORDER.map((row) => ({
        key: row.key,
        label: t(`member.${tierLabelKey(row.key)}`),
      })),
    [t],
  );

  const cardTierLabel = t(`member.${tierLabelKey(tier)}`);

  const progressInfo = useMemo(
    () => pointsToNextTier(tier, lifetimeEarned),
    [tier, lifetimeEarned],
  );

  const progressRatio = useMemo(
    () => tierProgressRatio(tier, lifetimeEarned),
    [tier, lifetimeEarned],
  );

  const benefitTitle = t("member.benefitsTitle", {
    tier: t(`member.${tierLabelKey(selectedTier)}`),
  });

  const benefits = useMemo(() => benefitsForTier(selectedTier, t), [selectedTier, t]);

  const comingSoon = () => Alert.alert(t("common.castnow"), t("member.comingSoon"));

  const pointsDisplay = Number.isInteger(availableBalance)
    ? String(availableBalance)
    : availableBalance.toFixed(1).replace(/\.0$/, "");

  if (!partnerOk) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={handleBack} activeOpacity={0.8}>
            <Ionicons name="arrow-back" size={24} color={C.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{t("member.title")}</Text>
          <View style={styles.headerRight} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={handleBack} activeOpacity={0.8}>
          <Ionicons name="arrow-back" size={24} color={C.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t("member.title")}</Text>
        <View style={styles.headerRight} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 140 + insets.bottom }]}
      >
        <View style={styles.statusCardWrap}>
          <LinearGradient
            colors={["#818CF8", "#6366F1", "#4F46E5"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.statusCard}
          >
            <View style={styles.statusDecorCircle} />
            <View style={[styles.statusDecorCircle, styles.statusDecorCircleSm]} />

            <Text style={styles.statusTierTitle}>{cardTierLabel}</Text>

            <View style={styles.pointsRow}>
              <MaterialCommunityIcons name="medal-outline" size={24} color="#C9A227" />
              <Text style={styles.pointsText}>
                {pointsDisplay} <Text style={styles.pointsUnit}>{t("member.pointsUnit")}</Text>
              </Text>
            </View>

            <View style={styles.trackWrap}>
              <View style={styles.trackBg}>
                <View style={[styles.trackFill, { width: `${progressRatio * 100}%` }]} />
              </View>
              <View style={[styles.thumb, { left: `${progressRatio * 100}%` }]}>
                <View style={styles.thumbInner}>
                  <MaterialCommunityIcons name="star-four-points" size={14} color={C.orangeDeep} />
                </View>
              </View>
            </View>

            {progressInfo ? (
              <Text style={styles.progressHint}>
                {t("member.pointsToNext", {
                  need: progressInfo.need,
                  tier: t(`member.${tierLabelKey(progressInfo.nextKey)}`),
                })}
              </Text>
            ) : (
              <Text style={styles.progressHint}>{t("member.maxTier")}</Text>
            )}
          </LinearGradient>
        </View>

        <View style={styles.quickRow}>
          <QuickAction
            icon={<MaterialCommunityIcons name="ticket-percent-outline" size={28} color="#6366F1" />}
            label={t("member.quickOffers")}
            onPress={comingSoon}
          />
          <QuickAction
            icon={<MaterialCommunityIcons name="history" size={28} color="#6366F1" />}
            label={t("member.quickHistory")}
            onPress={() => navigation.navigate("CPointsHistory")}
          />
          <QuickAction
            icon={<MaterialCommunityIcons name="help-circle-outline" size={28} color="#6366F1" />}
            label={t("member.quickHowTo")}
            onPress={() => navigation.navigate("CPointsHowTo")}
          />
        </View>

        <View style={styles.benefitsShell}>
          <View style={styles.tierTabsRow}>
            {tierTabs.map((tab) => {
              const active = tab.key === selectedTier;
              return (
                <Pressable key={tab.key} onPress={() => setSelectedTier(tab.key)} style={styles.tierTab}>
                  <Text style={[styles.tierTabText, active && styles.tierTabTextActive]}>{tab.label}</Text>
                  {active ? <View style={styles.tierTabUnderline} /> : <View style={styles.tierTabUnderlineSpacer} />}
                </Pressable>
              );
            })}
          </View>

          <View style={styles.benefitsCard}>
            <Text style={styles.benefitsHeading}>{benefitTitle}</Text>

            {benefits.map((line, i) => (
              <View key={i} style={styles.benefitLine}>
                <View style={styles.plusIcon}>
                  <Ionicons name="add" size={16} color="#FFFFFF" />
                </View>
                <Text style={styles.benefitText}>{line}</Text>
              </View>
            ))}

            <Text style={styles.benefitFootnote}>{t("member.redeemFootnote")}</Text>

            <TouchableOpacity activeOpacity={0.85} onPress={() => navigation.navigate("CPointsHowTo")} style={styles.seeMoreWrap}>
              <Text style={styles.seeMore}>{t("member.seeMore")}</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.recommendHeader}>
          <Text style={styles.recommendTitle}>{t("member.recommendTitle")}</Text>
          <Ionicons name="chevron-forward" size={18} color={C.greenLink} />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.voucherRow}
        >
          {[
            { title: "Voucher 30.000đ", sub: "Cho dịch vụ trong app", cost: "150" },
            { title: "Voucher 50.000đ", sub: "Ưu đãi đối tác", cost: "280" },
            { title: "Voucher 20.000đ", sub: "Dịch vụ gọn nhẹ", cost: "100" },
          ].map((v, idx) => (
            <LinearGradient
              key={idx}
              colors={["#EEF2FF", "#DDD6FE"]}
              style={styles.voucherCard}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <Text style={styles.voucherBrand}>CastNow</Text>
              <Text style={styles.voucherTitle}>{v.title}</Text>
              <Text style={styles.voucherSub} numberOfLines={2}>
                {v.sub}
              </Text>
              <View style={styles.voucherFooter}>
                <MaterialCommunityIcons name="medal-outline" size={16} color="#FFD54F" />
                <Text style={styles.voucherCost}>{v.cost}</Text>
              </View>
            </LinearGradient>
          ))}
        </ScrollView>
      </ScrollView>
    </SafeAreaView>
  );
}

function QuickAction({
  icon,
  label,
  onPress,
}: {
  icon: React.ReactNode;
  label: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity style={styles.quickItem} activeOpacity={0.88} onPress={onPress}>
      <View style={styles.quickCircle}>{icon}</View>
      <Text
        style={styles.quickLabel}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.78}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: C.canvas,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    paddingVertical: 10,
    backgroundColor: C.card,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(0,0,0,0.06)",
  },
  backBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 17,
    fontWeight: "700",
    color: C.text,
    letterSpacing: Platform.OS === "ios" ? -0.4 : undefined,
  },
  headerRight: {
    width: 44,
  },
  scrollContent: {
    paddingTop: 14,
    paddingHorizontal: 18,
  },
  statusCardWrap: {
    borderRadius: 18,
    overflow: "hidden",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOpacity: 0.12,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 8 },
      },
      android: { elevation: 5 },
    }),
  },
  statusCard: {
    borderRadius: 18,
    padding: 18,
    paddingBottom: 16,
    overflow: "hidden",
  },
  statusDecorCircle: {
    position: "absolute",
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: "rgba(255,255,255,0.14)",
    right: -36,
    top: -40,
  },
  statusDecorCircleSm: {
    width: 72,
    height: 72,
    borderRadius: 36,
    right: 72,
    top: 52,
    opacity: 0.9,
  },
  statusTierTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: C.text,
    marginBottom: 10,
    letterSpacing: -0.3,
  },
  pointsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 14,
  },
  pointsText: {
    fontSize: 22,
    fontWeight: "800",
    color: C.orangeDeep,
    letterSpacing: -0.5,
  },
  pointsUnit: {
    fontSize: 17,
    fontWeight: "700",
  },
  trackWrap: {
    height: 28,
    justifyContent: "center",
    marginBottom: 10,
  },
  trackBg: {
    height: 10,
    borderRadius: 5,
    backgroundColor: "rgba(255,255,255,0.95)",
    overflow: "hidden",
  },
  trackFill: {
    height: "100%",
    borderRadius: 5,
    backgroundColor: "rgba(255,255,255,0.35)",
  },
  thumb: {
    position: "absolute",
    width: 26,
    height: 26,
    borderRadius: 13,
    marginLeft: -13,
    top: 1,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOpacity: 0.18,
        shadowRadius: 5,
        shadowOffset: { width: 0, height: 2 },
      },
      android: { elevation: 3 },
    }),
  },
  thumbInner: {
    alignItems: "center",
    justifyContent: "center",
  },
  progressHint: {
    fontSize: 13,
    lineHeight: 18,
    color: "#3A3A3C",
    fontWeight: "500",
    paddingRight: 24,
  },
  quickRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 22,
    gap: 10,
    paddingHorizontal: 2,
  },
  quickItem: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
  },
  quickCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#EEF2FF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(99,102,241,0.18)",
    ...Platform.select({
      ios: {
        shadowColor: "#6366F1",
        shadowOpacity: 0.12,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 4 },
      },
      android: { elevation: 3 },
    }),
  },
  quickLabel: {
    width: "100%",
    fontSize: 11,
    lineHeight: 14,
    textAlign: "center",
    color: C.text,
    fontWeight: "600",
  },
  benefitsShell: {
    marginTop: 22,
    backgroundColor: C.card,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(0,0,0,0.06)",
    overflow: "hidden",
  },
  tierTabsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 6,
    paddingTop: 12,
  },
  tierTab: {
    flex: 1,
    alignItems: "center",
    minWidth: 0,
  },
  tierTabText: {
    fontSize: 14,
    color: C.muted,
    fontWeight: "500",
    paddingBottom: 8,
  },
  tierTabTextActive: {
    color: C.text,
    fontWeight: "700",
  },
  tierTabUnderline: {
    height: 3,
    width: "100%",
    backgroundColor: C.orange,
    borderRadius: 2,
  },
  tierTabUnderlineSpacer: {
    height: 3,
    width: "100%",
  },
  benefitsCard: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 14,
  },
  benefitsHeading: {
    fontSize: 16,
    fontWeight: "700",
    color: C.text,
    marginBottom: 14,
    letterSpacing: -0.3,
  },
  benefitLine: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 12,
  },
  plusIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: C.tealPlus,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  benefitText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    color: "#48484A",
    fontWeight: "400",
  },
  benefitFootnote: {
    fontSize: 13,
    lineHeight: 18,
    color: C.orange,
    fontWeight: "600",
    marginTop: 4,
    marginBottom: 12,
  },
  seeMoreWrap: {
    alignSelf: "flex-end",
  },
  seeMore: {
    fontSize: 14,
    fontWeight: "700",
    color: C.greenLink,
  },
  recommendHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 28,
    marginBottom: 12,
    paddingHorizontal: 2,
  },
  recommendTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: C.text,
    letterSpacing: -0.3,
  },
  voucherRow: {
    gap: 12,
    paddingBottom: 8,
  },
  voucherCard: {
    width: SCREEN_W * 0.56,
    borderRadius: 14,
    padding: 14,
    minHeight: 140,
    justifyContent: "space-between",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,138,0,0.2)",
  },
  voucherBrand: {
    fontSize: 11,
    fontWeight: "800",
    color: C.orangeDeep,
    letterSpacing: 0.5,
  },
  voucherTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: C.text,
    marginTop: 6,
    letterSpacing: -0.4,
  },
  voucherSub: {
    fontSize: 12,
    color: C.muted,
    marginTop: 4,
    lineHeight: 16,
  },
  voucherFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 12,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  voucherCost: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 14,
  },
});
