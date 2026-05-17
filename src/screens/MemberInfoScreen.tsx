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

import type { AccountStackParamList } from "../navigation/accountStackTypes";
import { castnowCustomer } from "../theme/customerTheme";

const { width: SCREEN_W } = Dimensions.get("window");

const C = {
  orange: castnowCustomer.orange,
  orangeDeep: castnowCustomer.orangeDeep,
  orangeSoft: castnowCustomer.orangeSoft,
  text: castnowCustomer.text,
  muted: castnowCustomer.textMuted,
  greenLink: castnowCustomer.accentTeal,
  tealPlus: castnowCustomer.tealPlus,
  canvas: castnowCustomer.canvas,
  card: castnowCustomer.card,
};

type TierKey = "member" | "silver" | "gold" | "platinum";

const TIER_ORDER: { key: TierKey; label: string }[] = [
  { key: "member", label: "Thành viên" },
  { key: "silver", label: "Bạc" },
  { key: "gold", label: "Vàng" },
  { key: "platinum", label: "Bạch kim" },
];

const TIER_POINTS_THRESHOLD: Record<TierKey, number> = {
  member: 0,
  silver: 200,
  gold: 600,
  platinum: 1500,
};

const BENEFITS: Record<TierKey, string[]> = {
  member: [
    "Dùng điểm cPoint để đổi những phần quà hấp dẫn từ CastNow và các đối tác của CastNow.",
  ],
  silver: [
    "Dùng điểm cPoint để đổi những phần quà hấp dẫn từ CastNow và các đối tác của CastNow.",
    "Được hưởng hệ số ưu đãi nhân 1.1.",
    "Được hưởng những ưu đãi đặc biệt riêng của thành viên hạng \"Bạc\".",
  ],
  gold: [
    "Dùng điểm cPoint để đổi những phần quà hấp dẫn từ CastNow và các đối tác của CastNow.",
    "Được hưởng hệ số ưu đãi nhân 1.2.",
    "Được hưởng những ưu đãi đặc biệt riêng của thành viên hạng \"Vàng\".",
  ],
  platinum: [
    "Dùng điểm cPoint để đổi những phần quà hấp dẫn từ CastNow và các đối tác của CastNow.",
    "Được hưởng hệ số ưu đãi nhân 1.4.",
    "Được hưởng những ưu đãi đặc biệt riêng của thành viên hạng \"Bạch kim\".",
    "Ưu tiên khi đặt lịch trên ứng dụng.",
  ],
};

/** Demo: sau này lấy từ backend / profile */
const MOCK_POINTS = 0;
const MOCK_LOYALTY_TIER: TierKey = "member";

function pointsToNextTier(current: TierKey, points: number): { need: number; nextLabel: string } | null {
  const idx = TIER_ORDER.findIndex((t) => t.key === current);
  if (idx < 0 || idx >= TIER_ORDER.length - 1) return null;
  const next = TIER_ORDER[idx + 1].key;
  const threshold = TIER_POINTS_THRESHOLD[next];
  const need = Math.max(0, threshold - points);
  return { need, nextLabel: TIER_ORDER[idx + 1].label };
}

export default function MemberInfoScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AccountStackParamList>>();
  const route = useRoute<RouteProp<AccountStackParamList, "MemberInfo">>();
  const entrySource = route.params?.entrySource ?? "account";

  const handleBack = useCallback(() => {
    if (entrySource === "home") {
      navigation.pop();
      navigation.getParent()?.navigate("Home");
      return;
    }
    navigation.goBack();
  }, [entrySource, navigation]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        handleBack();
        return true;
      });
      return () => sub.remove();
    }, [handleBack]),
  );

  const insets = useSafeAreaInsets();
  const [selectedTier, setSelectedTier] = useState<TierKey>(MOCK_LOYALTY_TIER);

  const cardTierLabel = useMemo(() => TIER_ORDER.find((t) => t.key === MOCK_LOYALTY_TIER)?.label ?? "Thành viên", []);

  const progressInfo = useMemo(() => pointsToNextTier(MOCK_LOYALTY_TIER, MOCK_POINTS), []);

  const progressRatio = useMemo(() => {
    if (!progressInfo) return 1;
    const curThreshold = TIER_POINTS_THRESHOLD[MOCK_LOYALTY_TIER];
    const idx = TIER_ORDER.findIndex((t) => t.key === MOCK_LOYALTY_TIER);
    const nextKey = idx >= 0 && idx < TIER_ORDER.length - 1 ? TIER_ORDER[idx + 1].key : MOCK_LOYALTY_TIER;
    const nextThreshold = TIER_POINTS_THRESHOLD[nextKey];
    const span = nextThreshold - curThreshold;
    if (span <= 0) return 1;
    return Math.min(1, Math.max(0, (MOCK_POINTS - curThreshold) / span));
  }, [progressInfo]);

  const benefitTitle = useMemo(() => {
    const label = TIER_ORDER.find((t) => t.key === selectedTier)?.label ?? "";
    return `Đặc quyền dành cho thành viên ${label}`;
  }, [selectedTier]);

  const benefits = BENEFITS[selectedTier];

  const comingSoon = () => Alert.alert("CastNow", "Tính năng đang được hoàn thiện.");

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={handleBack} activeOpacity={0.8}>
          <Ionicons name="arrow-back" size={24} color={C.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Thông tin thành viên</Text>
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
                {MOCK_POINTS} <Text style={styles.pointsUnit}>cPoint</Text>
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
                Tích lũy thêm {progressInfo.need} cPoint để thăng hạng {progressInfo.nextLabel}
              </Text>
            ) : (
              <Text style={styles.progressHint}>Bạn đang ở hạng cao nhất. Cảm ơn bạn đã đồng hành cùng CastNow!</Text>
            )}
          </LinearGradient>
        </View>

        <View style={styles.quickRow}>
          <QuickAction
            icon={<MaterialCommunityIcons name="ticket-percent-outline" size={22} color={C.orange} />}
            label="Xem các ưu đãi"
            onPress={comingSoon}
          />
          <QuickAction
            icon={<MaterialCommunityIcons name="history" size={22} color={C.orange} />}
            label="Lịch sử cPoints"
            onPress={comingSoon}
          />
          <QuickAction
            icon={<MaterialCommunityIcons name="help-circle-outline" size={22} color={C.orange} />}
            label={'Làm thế nào để tích điểm\ncPoints'}
            onPress={comingSoon}
          />
        </View>

        <View style={styles.benefitsShell}>
          <View style={styles.tierTabsRow}>
            {TIER_ORDER.map((t) => {
              const active = t.key === selectedTier;
              return (
                <Pressable key={t.key} onPress={() => setSelectedTier(t.key)} style={styles.tierTab}>
                  <Text style={[styles.tierTabText, active && styles.tierTabTextActive]}>{t.label}</Text>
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

            <Text style={styles.benefitFootnote}>Đổi điểm không ảnh hưởng đến tiến độ hạng mức</Text>

            <TouchableOpacity activeOpacity={0.85} onPress={comingSoon} style={styles.seeMoreWrap}>
              <Text style={styles.seeMore}>Xem thêm</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.recommendHeader}>
          <Text style={styles.recommendTitle}>Đề xuất cho bạn</Text>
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
  const w = (SCREEN_W - 18 * 2 - 16 * 2) / 3;
  return (
    <TouchableOpacity style={[styles.quickItem, { width: w }]} activeOpacity={0.88} onPress={onPress}>
      <View style={styles.quickCircle}>{icon}</View>
      <Text style={styles.quickLabel} numberOfLines={3}>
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
    gap: 12,
  },
  quickItem: {
    alignItems: "center",
  },
  quickCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: C.orangeSoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,138,0,0.2)",
  },
  quickLabel: {
    fontSize: 11,
    lineHeight: 15,
    textAlign: "center",
    color: C.text,
    fontWeight: "500",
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
