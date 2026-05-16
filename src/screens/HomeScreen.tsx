import React, { useMemo } from "react";
import {
  Alert,
  Dimensions,
  ImageBackground,
  ImageSourcePropType,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { Feather, Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import CastNowServiceTile from "../components/CastNowServiceTile";
import WorkerModeSwitchButton from "../components/WorkerModeSwitchButton";
import { emulatorPerformanceModeActive } from "../lib/runtimeTargets";
import { castnowCustomer } from "../theme/customerTheme";
import { useFavoriteServices } from "../contexts/FavoriteServicesContext";
import { useUser } from "../contexts/UserContext";
import type { BookingFlowSelection } from "../navigation/HomeStack";

type Props = {
  onOpenLogin: () => void;
  onOpenExploreServices: () => void;
  onOpenBooking: (selectedService?: BookingFlowSelection) => void;
  onOpenChatList?: () => void;
};

type RewardItem = {
  id: string;
  partner: string;
  title: string;
  subtitle: string;
  image: string;
};

type PromoSlide = {
  id: string;
  tag: string;
  headline: string;
  /** URL từ mạng (cần kiểm tra còn 200 — một số id Unsplash đã 404). */
  image?: string;
  /** Ảnh bundle trong app — ưu tiên khi có. */
  imageLocal?: ImageSourcePropType;
  /** Gradient phủ ảnh — mặc định tối dưới; slide tPoints dùng ngang để lộ ảnh bên phải. */
  overlayColors?: readonly [string, string, ...string[]];
  overlayStart?: { x: number; y: number };
  overlayEnd?: { x: number; y: number };
};

const PROMO_TPOINTS_IMAGE = require("@assets/images/promo-reward-banner.png");

const SCREEN_W = Dimensions.get("window").width;

const promoSlides: PromoSlide[] = [
  {
    id: "p1",
    tag: "CASTNOW",
    headline: "Tìm casting – nhận booking – xây dựng portfolio",
    image:
      "https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=800&auto=format&fit=crop",
  },
  {
    id: "p2",
    tag: "LOOKBOOK & SỰ KIỆN",
    headline: "Chụp lookbook, sản phẩm, sự kiện — chọn đúng ekip cho brief của bạn",
    image:
      "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?q=80&w=800&auto=format&fit=crop",
  },
  {
    id: "p3",
    tag: "ƯU ĐÃI",
    headline: "Tích tPoints — đổi quà cùng đối tác CastNow",
    imageLocal: PROMO_TPOINTS_IMAGE,
    overlayColors: ["rgba(15,23,42,0.82)", "rgba(15,23,42,0.35)", "transparent"],
    overlayStart: { x: 0, y: 0.5 },
    overlayEnd: { x: 1, y: 0.5 },
  },
];

const rewards: RewardItem[] = [
  {
    id: "1",
    partner: "Đối tác ẩm thực",
    title: "Voucher 30.000đ",
    subtitle: "Ưu đãi đồ uống & đồ ăn",
    image:
      "https://images.unsplash.com/photo-1519821172141-b5d8d1f79cbb?q=80&w=600&auto=format&fit=crop",
  },
  {
    id: "2",
    partner: "Nhà hàng đối tác",
    title: "Voucher 25.000đ",
    subtitle: "Giảm trực tiếp trên hóa đơn",
    image:
      "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?q=80&w=600&auto=format&fit=crop",
  },
  {
    id: "3",
    partner: "Fast food",
    title: "Voucher 50.000đ",
    subtitle: "Combo gia đình cuối tuần",
    image:
      "https://images.unsplash.com/photo-1561758033-d89a9ad46330?q=80&w=600&auto=format&fit=crop",
  },
];

const cardShadow = Platform.select({
  ios: {
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  android: {
    elevation: 4,
  },
});

const C = {
  brand: castnowCustomer.primary,
  linkTeal: castnowCustomer.accentTeal,
  redNew: "#EF4444",
};

function HeaderLoggedOut({
  onOpenLogin,
  onChatPress,
}: {
  onOpenLogin: () => void;
  onChatPress?: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <LinearGradient
      colors={["#4F46E5", "#6366F1", "#A5B4FC"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.headerGradient, { paddingTop: insets.top + 14, paddingBottom: 22 }]}
    >
      <View style={styles.headerTopRow}>
        <Text style={styles.headerHello}>Xin chào</Text>
        <View style={styles.headerActionsRow}>
          <TouchableOpacity activeOpacity={0.88} style={styles.chatBtn} onPress={onChatPress}>
            <Ionicons name="chatbubble-ellipses-outline" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      <TouchableOpacity activeOpacity={0.92} style={styles.authOuter} onPress={onOpenLogin}>
        <View style={styles.authInner}>
          <Text style={styles.authText}>Đăng nhập / Tạo tài khoản</Text>
        </View>
      </TouchableOpacity>
    </LinearGradient>
  );
}

function HeaderLoggedIn({
  displayName,
  onChatPress,
  onRegisterPartner,
}: {
  displayName: string;
  onChatPress: () => void;
  onRegisterPartner?: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <LinearGradient
      colors={["#4F46E5", "#6366F1", "#A5B4FC"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.headerGradient, { paddingTop: insets.top + 14, paddingBottom: 28 }]}
    >
      <View style={styles.headerTopRow}>
        <Text style={styles.headerHelloLoggedIn} numberOfLines={1}>
          Xin chào {displayName}
        </Text>
        <View style={styles.headerActionsRow}>
          <WorkerModeSwitchButton variant="compact" onRegisterPartner={onRegisterPartner} />
          <TouchableOpacity activeOpacity={0.88} style={styles.chatBtn} onPress={onChatPress}>
            <Ionicons name="chatbubble-ellipses-outline" size={22} color="#FFFFFF" />
            <View style={styles.notifDot} />
          </TouchableOpacity>
        </View>
      </View>
    </LinearGradient>
  );
}

function WalletPointsSummary({
  balanceLabel,
  pointsLabel,
  onWalletPress,
  onPointsPress,
}: {
  balanceLabel: string;
  pointsLabel: string;
  onWalletPress: () => void;
  onPointsPress: () => void;
}) {
  return (
    <View style={[styles.summaryCard, cardShadow]}>
      <TouchableOpacity style={styles.summaryHalf} activeOpacity={0.88} onPress={onWalletPress}>
        <View style={styles.summaryCoinWrap}>
          <Text style={styles.summaryCoinLetter}>t</Text>
        </View>
        <View style={styles.summaryHalfSpacer} />
        <Text style={styles.summaryValue}>{balanceLabel}</Text>
        <Ionicons name="chevron-forward" size={18} color="#C7C7CC" style={styles.summaryChevron} />
      </TouchableOpacity>

      <View style={styles.summaryDivider} />

      <TouchableOpacity style={styles.summaryHalf} activeOpacity={0.88} onPress={onPointsPress}>
        <MaterialCommunityIcons name="medal-outline" size={26} color="#D4AF37" />
        <View style={styles.summaryHalfSpacer} />
        <Text style={styles.summaryValue}>{pointsLabel}</Text>
        <Ionicons name="chevron-forward" size={18} color="#C7C7CC" style={styles.summaryChevron} />
      </TouchableOpacity>
    </View>
  );
}

function PromoCarousel({
  onPromoPress,
  reduceNetworkImages,
}: {
  onPromoPress: () => void;
  /** Trên emulator: tránh Fetch + decode Fresco chồng nhiều URL lớn. */
  reduceNetworkImages: boolean;
}) {
  const slideW = SCREEN_W - 36;
  const snap = slideW + 12;

  return (
    <ScrollView
      horizontal
      decelerationRate="fast"
      snapToInterval={snap}
      snapToAlignment="start"
      disableIntervalMomentum
      removeClippedSubviews={Platform.OS === "android"}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[styles.promoScrollContent, { paddingRight: 18 }]}
    >
      {promoSlides.map((slide) => (
        <TouchableOpacity
          key={slide.id}
          activeOpacity={0.95}
          style={[styles.promoCard, { width: slideW }]}
          onPress={onPromoPress}
        >
          {reduceNetworkImages && !slide.imageLocal && slide.image ? (
            <LinearGradient
              colors={["#3730a3", "#6366f1", "#a5b4fc"]}
              start={{ x: 0.1, y: 0.2 }}
              end={{ x: 0.9, y: 0.95 }}
              style={[styles.promoImage, styles.promoImageRadius]}
            >
              <LinearGradient
                colors={
                  slide.overlayColors ?? (["rgba(0,0,0,0.05)", "rgba(0,0,0,0.55)"] as const)
                }
                style={styles.promoOverlay}
                start={slide.overlayStart ?? { x: 0.5, y: 0 }}
                end={slide.overlayEnd ?? { x: 0.5, y: 1 }}
              >
                <View style={styles.promoTag}>
                  <Text style={styles.promoTagText}>{slide.tag}</Text>
                </View>
                <Text style={styles.promoHeadline}>{slide.headline}</Text>
                <View style={styles.promoCta}>
                  <Text style={styles.promoCtaText}>Đăng ký ngay</Text>
                </View>
              </LinearGradient>
            </LinearGradient>
          ) : (
            <ImageBackground
              source={slide.imageLocal ?? { uri: slide.image! }}
              style={styles.promoImage}
              imageStyle={styles.promoImageRadius}
              resizeMode="cover"
            >
              <LinearGradient
                colors={
                  slide.overlayColors ?? (["rgba(0,0,0,0.05)", "rgba(0,0,0,0.55)"] as const)
                }
                style={styles.promoOverlay}
                start={slide.overlayStart ?? { x: 0.5, y: 0 }}
                end={slide.overlayEnd ?? { x: 0.5, y: 1 }}
              >
                <View style={styles.promoTag}>
                  <Text style={styles.promoTagText}>{slide.tag}</Text>
                </View>
                <Text style={styles.promoHeadline}>{slide.headline}</Text>
                <View style={styles.promoCta}>
                  <Text style={styles.promoCtaText}>Đăng ký ngay</Text>
                </View>
              </LinearGradient>
            </ImageBackground>
          )}
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

export default function HomeScreen({
  onOpenLogin,
  onOpenExploreServices,
  onOpenBooking,
  onOpenChatList,
}: Props) {
  const navigation = useNavigation();
  const { user } = useUser();
  const { homeServices } = useFavoriteServices();
  /** Giảm tải emulator: không realtime + ít decode ảnh mạng (xem PromoCarousel / quà). */
  const reduceNetworkHeavyWork = useMemo(() => emulatorPerformanceModeActive(), []);

  const isLoggedIn = !!user?.authUid;

  const displayName = useMemo(() => {
    if (!user) return "Khách";
    const raw =
      user.displayName?.trim() ||
      user.phoneNumber?.trim() ||
      user.email?.trim() ||
      "";
    return raw || "Khách";
  }, [user]);

  const openMemberPoints = () => {
    const tabNav = navigation.getParent();
    (tabNav as { navigate: (name: string, params?: object) => void } | undefined)?.navigate("Account", {
      screen: "MemberInfo",
      params: { entrySource: "home" },
    });
  };

  const walletSoon = () => {
    Alert.alert("CastNow", "Ví và thanh toán đang được hoàn thiện.");
  };

  const openChat = () => {
    if (onOpenChatList) {
      onOpenChatList();
      return;
    }
    Alert.alert("CastNow", "Tin nhắn đang được hoàn thiện.");
  };

  const rewardsSoon = () => {
    Alert.alert("CastNow", "Đổi quà tPoints đang được hoàn thiện.");
  };

  const promoSoon = () => {
    Alert.alert("CastNow", "Chương trình đang được cập nhật.");
  };

  const openPartnerRegistration = () => {
    const tabNav = navigation.getParent();
    (tabNav as { navigate: (name: string, params?: object) => void } | undefined)?.navigate("Account", {
      screen: "PartnerRegister",
    });
  };

  return (
    <>
      <StatusBar style="light" />
      <View style={styles.screen}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          removeClippedSubviews={Platform.OS === "android"}
          contentContainerStyle={styles.scrollContent}
        >
        {isLoggedIn ? (
          <>
            <HeaderLoggedIn
              displayName={displayName}
              onChatPress={openChat}
              onRegisterPartner={openPartnerRegistration}
            />
            <View style={styles.summaryOverlap}>
              <WalletPointsSummary
                balanceLabel="0 đ"
                pointsLabel="0 tPoints"
                onWalletPress={walletSoon}
                onPointsPress={openMemberPoints}
              />
            </View>
          </>
        ) : (
          <HeaderLoggedOut onOpenLogin={onOpenLogin} onChatPress={openChat} />
        )}

        <View style={[styles.sectionCard, isLoggedIn ? styles.sectionCardLoggedIn : null]}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Hạng mục</Text>
            <View style={styles.sectionHeaderRight}>
              <TouchableOpacity activeOpacity={0.85} onPress={onOpenExploreServices} style={styles.viewAllBtn}>
                <Text style={styles.sectionLink}>Xem tất cả</Text>
              </TouchableOpacity>
              <Feather name="chevron-right" size={18} color={C.linkTeal} />
            </View>
          </View>

          <View style={styles.servicesGrid}>
            {homeServices.map((item) => (
              <CastNowServiceTile
                key={item.id}
                item={item}
                badge="none"
                onPress={() => onOpenBooking({ id: item.id, title: item.title })}
              />
            ))}
          </View>
        </View>

        <View style={styles.promoSection}>
          <PromoCarousel onPromoPress={promoSoon} reduceNetworkImages={reduceNetworkHeavyWork} />
        </View>

        <View style={styles.rewardsWrap}>
          <View style={[styles.sectionHeaderRow, styles.rewardsHeader]}>
            <TouchableOpacity activeOpacity={0.85} style={styles.rewardsTitleRow} onPress={rewardsSoon}>
              <Text style={styles.sectionTitle}>tPoints & quà</Text>
              <Feather name="chevron-right" size={20} color={C.linkTeal} />
            </TouchableOpacity>
          </View>

          <ScrollView
            horizontal
            removeClippedSubviews={Platform.OS === "android"}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.rewardsScrollContent}
          >
            {rewards.map((item, index) => (
              <TouchableOpacity key={item.id} activeOpacity={0.9} style={styles.rewardCard} onPress={rewardsSoon}>
                {reduceNetworkHeavyWork ? (
                  <LinearGradient
                    colors={index % 3 === 0 ? ["#1e293b", "#475569"] : index % 3 === 1 ? ["#312e81", "#7c3aed"] : ["#14532d", "#15803d"]}
                    style={[styles.rewardImage, styles.rewardImageStyle]}
                  >
                    <LinearGradient
                      colors={["rgba(0,0,0,0.06)", "rgba(0,0,0,0.38)", "rgba(0,0,0,0.52)"]}
                      start={{ x: 0.5, y: 0 }}
                      end={{ x: 0.5, y: 1 }}
                      style={styles.rewardOverlay}
                    >
                      <Text style={styles.rewardPartner}>{item.partner}</Text>
                      <View style={styles.rewardChip}>
                        <Text style={styles.rewardChipText}>tPoints</Text>
                      </View>
                      <View style={{ flex: 1 }} />
                      <View>
                        <Text style={styles.rewardTitle} numberOfLines={2}>
                          {item.title}
                        </Text>
                        <Text style={styles.rewardSubtitle} numberOfLines={2}>
                          {item.subtitle}
                        </Text>
                      </View>
                    </LinearGradient>
                  </LinearGradient>
                ) : (
                  <ImageBackground source={{ uri: item.image }} style={styles.rewardImage} imageStyle={styles.rewardImageStyle}>
                    <LinearGradient
                      colors={["rgba(0,0,0,0.06)", "rgba(0,0,0,0.38)", "rgba(0,0,0,0.52)"]}
                      start={{ x: 0.5, y: 0 }}
                      end={{ x: 0.5, y: 1 }}
                      style={styles.rewardOverlay}
                    >
                      <Text style={styles.rewardPartner}>{item.partner}</Text>
                      <View style={styles.rewardChip}>
                        <Text style={styles.rewardChipText}>tPoints</Text>
                      </View>
                      <View style={{ flex: 1 }} />
                      <View>
                        <Text style={styles.rewardTitle} numberOfLines={2}>
                          {item.title}
                        </Text>
                        <Text style={styles.rewardSubtitle} numberOfLines={2}>
                          {item.subtitle}
                        </Text>
                      </View>
                    </LinearGradient>
                  </ImageBackground>
                )}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </ScrollView>
    </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F2F2F7",
  },
  scrollContent: {
    paddingBottom: 150,
  },
  headerGradient: {
    overflow: "hidden",
    paddingHorizontal: 18,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerHello: {
    fontSize: 28,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: Platform.OS === "ios" ? -0.5 : undefined,
  },
  headerHelloLoggedIn: {
    flex: 1,
    paddingRight: 12,
    fontSize: 22,
    fontWeight: "700",
    color: "#FFFFFF",
    letterSpacing: Platform.OS === "ios" ? -0.35 : undefined,
  },
  headerActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  chatBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.22)",
    overflow: "hidden",
  },
  notifDot: {
    position: "absolute",
    top: 8,
    right: 9,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: C.redNew,
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
  },
  authOuter: {
    marginTop: 18,
    alignSelf: "center",
    width: "100%",
  },
  authInner: {
    minHeight: 50,
    borderRadius: 999,
    backgroundColor: "#FFF9F2",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.72)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  authText: {
    fontSize: 16,
    fontWeight: "800",
    color: "#16A34A",
  },
  summaryOverlap: {
    marginTop: -18,
    paddingHorizontal: 16,
    marginBottom: 6,
    zIndex: 2,
  },
  summaryCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 12,
    minHeight: 72,
  },
  summaryHalf: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 6,
  },
  summaryHalfSpacer: {
    flex: 1,
    minWidth: 4,
  },
  summaryChevron: {
    marginLeft: 2,
  },
  summaryDivider: {
    width: StyleSheet.hairlineWidth,
    height: 40,
    backgroundColor: "#E5E5EA",
  },
  summaryCoinWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#FFD569",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#F5C542",
  },
  summaryCoinLetter: {
    fontSize: 15,
    fontWeight: "900",
    color: "#B8860B",
  },
  summaryValue: {
    fontSize: 15,
    fontWeight: "700",
    color: "#1C1C1E",
    letterSpacing: -0.2,
  },
  sectionCard: {
    marginTop: 16,
    marginHorizontal: 12,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 12,
    ...(cardShadow ?? {}),
  },
  sectionCardLoggedIn: {
    marginTop: 10,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  sectionHeaderRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  viewAllBtn: {
    flexDirection: "row",
    alignItems: "center",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1F2937",
    letterSpacing: -0.3,
  },
  sectionLink: {
    fontSize: 14,
    fontWeight: "700",
    color: C.linkTeal,
  },
  servicesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 10,
    columnGap: 0,
    paddingBottom: 4,
  },
  promoSection: {
    marginTop: 14,
    marginBottom: 4,
  },
  promoScrollContent: {
    paddingLeft: 18,
  },
  promoCard: {
    marginRight: 12,
    borderRadius: 16,
    overflow: "hidden",
    height: 168,
    ...(cardShadow ?? {}),
  },
  promoImage: {
    flex: 1,
    justifyContent: "flex-end",
  },
  promoImageRadius: {
    borderRadius: 16,
  },
  promoOverlay: {
    flex: 1,
    padding: 14,
    justifyContent: "flex-end",
  },
  promoTag: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(59,130,246,0.95)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginBottom: 10,
  },
  promoTagText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  promoHeadline: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "800",
    lineHeight: 22,
    letterSpacing: -0.3,
    marginBottom: 12,
    maxWidth: "72%",
  },
  promoCta: {
    alignSelf: "flex-start",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
  promoCtaText: {
    color: C.brand,
    fontWeight: "800",
    fontSize: 13,
    letterSpacing: 0.2,
  },
  rewardsWrap: {
    marginTop: 12,
    marginHorizontal: 12,
  },
  rewardsHeader: {
    paddingHorizontal: 6,
    marginBottom: 10,
  },
  rewardsTitleRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
  },
  rewardsScrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  rewardCard: {
    width: 168,
    height: 216,
    borderRadius: 18,
    overflow: "hidden",
    marginRight: 14,
    backgroundColor: "#FFFFFF",
    ...(cardShadow ?? {}),
  },
  rewardImage: {
    flex: 1,
    justifyContent: "flex-end",
  },
  rewardImageStyle: {
    borderRadius: 18,
  },
  rewardOverlay: {
    flex: 1,
    padding: 12,
  },
  rewardPartner: {
    fontSize: 11,
    fontWeight: "800",
    color: "#FFFFFF",
    textShadowColor: "rgba(0,0,0,0.35)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
    marginBottom: 8,
  },
  rewardChip: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.22)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
  },
  rewardChipText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  rewardTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "800",
    color: "#FFFFFF",
    marginBottom: 4,
  },
  rewardSubtitle: {
    fontSize: 12,
    lineHeight: 16,
    color: "rgba(255,255,255,0.92)",
  },
});
