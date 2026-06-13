import React, { useCallback, useMemo, useState } from "react";
import type { ImageSourcePropType } from "react-native";
import {
  Alert,
  Dimensions,
  Image,
  ImageBackground,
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
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import CastNowServiceTile from "../components/CastNowServiceTile";
import { PartnerHomeScheduleEditor } from "../components/PartnerHomeScheduleEditor";
import WorkerModeSwitchButton from "../components/WorkerModeSwitchButton";
import {
  CASTNOW_HOME_PROMO_IMAGES,
  CASTNOW_HOME_REWARD_IMAGES,
} from "../constants/castnowHomeImages";
import { castnowServiceById } from "../data/castnowServices";
import { castnowCustomer } from "../theme/customerTheme";
import { useAppMode } from "../contexts/AppModeContext";
import { useCustomerHomeChatUnreadDot } from "../contexts/CustomerChatReadContext";
import { useWorkerAnyCustomerUnread } from "../contexts/WorkerChatReadContext";
import { useCustomerNotificationFeed } from "../contexts/CustomerNotificationFeedContext";
import { useFavoriteServices } from "../contexts/FavoriteServicesContext";
import { useLocale } from "../contexts/LocaleContext";
import { getServiceTitle } from "../i18n/services";
import { getLocaleCatalog } from "../i18n/translate";
import { useCPoints } from "../contexts/CPointsContext";
import { useUser } from "../contexts/UserContext";
import { useMarketplace } from "../contexts/MarketplaceContext";
import { isCastNowPartner } from "../lib/partnerAccess";
import { isSupabaseConfigured } from "../lib/supabase";
import { getCustomerWalletSummary } from "../lib/supabaseService";
import type { BookingFlowSelection } from "../navigation/HomeStack";

function formatHomeWalletVnd(n: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(Math.max(0, Math.round(n)))} đ`;
}

type Props = {
  onOpenLogin: () => void;
  onOpenExploreServices: () => void;
  onOpenBooking: (selectedService?: BookingFlowSelection) => void;
  onOpenChatList?: () => void;
  onOpenNotifications?: () => void;
};

type PromoSlideMeta = {
  id: string;
  image: ImageSourcePropType;
  overlayColors?: readonly [string, string, ...string[]];
  overlayStart?: { x: number; y: number };
  overlayEnd?: { x: number; y: number };
};

const SCREEN_W = Dimensions.get("window").width;

const promoMeta: PromoSlideMeta[] = [
  { id: "p1", image: CASTNOW_HOME_PROMO_IMAGES.casting },
  { id: "p2", image: CASTNOW_HOME_PROMO_IMAGES.lookbook },
  {
    id: "p3",
    image: CASTNOW_HOME_PROMO_IMAGES.cPoints,
    overlayColors: ["rgba(15,23,42,0.82)", "rgba(15,23,42,0.35)", "transparent"],
    overlayStart: { x: 0, y: 0.5 },
    overlayEnd: { x: 1, y: 0.5 },
  },
];

const rewardImages = [
  CASTNOW_HOME_REWARD_IMAGES.topup,
  CASTNOW_HOME_REWARD_IMAGES.highlands,
  CASTNOW_HOME_REWARD_IMAGES.restaurant,
] as const;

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
  helloLabel,
  authCta,
}: {
  onOpenLogin: () => void;
  onChatPress?: () => void;
  helloLabel: string;
  authCta: string;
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
        <Text style={styles.headerHello}>{helloLabel}</Text>
        <View style={styles.headerActionsRow}>
          <TouchableOpacity activeOpacity={0.88} style={styles.chatBtn} onPress={onChatPress}>
            <Ionicons name="chatbubble-ellipses-outline" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      <TouchableOpacity activeOpacity={0.92} style={styles.authOuter} onPress={onOpenLogin}>
        <View style={styles.authInner}>
          <Text style={styles.authText}>{authCta}</Text>
        </View>
      </TouchableOpacity>
    </LinearGradient>
  );
}

function HeaderLoggedIn({
  displayName,
  onChatPress,
  onRegisterPartner,
  helloNameLabel,
  onNotificationsPress,
  notificationUnreadCount,
  notificationsA11yLabel,
  showChatUnreadDot,
  showWorkerModeSwitch,
}: {
  displayName: string;
  onChatPress: () => void;
  onRegisterPartner?: () => void;
  helloNameLabel: string;
  onNotificationsPress?: () => void;
  notificationUnreadCount: number;
  notificationsA11yLabel: string;
  showChatUnreadDot: boolean;
  /** Ẩn khi đang ở chế độ đối tác — casting đã có tab Activity; chỉ cần nút chuông + chat. */
  showWorkerModeSwitch: boolean;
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
          {helloNameLabel}
        </Text>
        <View style={styles.headerActionsRow}>
          {showWorkerModeSwitch ? (
            <WorkerModeSwitchButton variant="compact" onRegisterPartner={onRegisterPartner} />
          ) : null}
          <TouchableOpacity
            activeOpacity={0.88}
            style={styles.chatBtn}
            onPress={onNotificationsPress}
            accessibilityRole="button"
            accessibilityLabel={notificationsA11yLabel}
          >
            <Ionicons name="notifications-outline" size={22} color="#FFFFFF" />
            {notificationUnreadCount > 0 ? <View style={styles.bellDot} /> : null}
          </TouchableOpacity>
          <TouchableOpacity activeOpacity={0.88} style={styles.chatBtn} onPress={onChatPress}>
            <Ionicons name="chatbubble-ellipses-outline" size={22} color="#FFFFFF" />
            {showChatUnreadDot ? <View style={styles.notifDot} /> : null}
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
  showPoints,
  avatarUri,
}: {
  balanceLabel: string;
  pointsLabel: string;
  onWalletPress: () => void;
  onPointsPress?: () => void;
  showPoints: boolean;
  avatarUri?: string;
}) {
  return (
    <View style={[styles.summaryCard, cardShadow]}>
      <TouchableOpacity
        style={[styles.summaryHalf, !showPoints && styles.summaryHalfFull]}
        activeOpacity={0.88}
        onPress={onWalletPress}
      >
        <View style={styles.summaryWalletAvatarWrap}>
          {avatarUri ? (
            <Image source={{ uri: avatarUri }} style={styles.summaryWalletAvatarImg} />
          ) : (
            <MaterialCommunityIcons name="account-circle" size={30} color="#94A3B8" />
          )}
        </View>
        <View style={styles.summaryHalfSpacer} />
        <Text style={styles.summaryValue}>{balanceLabel}</Text>
        <Ionicons name="chevron-forward" size={18} color="#C7C7CC" style={styles.summaryChevron} />
      </TouchableOpacity>

      {showPoints ? (
        <>
          <View style={styles.summaryDivider} />
          <TouchableOpacity style={styles.summaryHalf} activeOpacity={0.88} onPress={onPointsPress}>
            <MaterialCommunityIcons name="medal-outline" size={26} color="#D4AF37" />
            <View style={styles.summaryHalfSpacer} />
            <Text style={styles.summaryValue}>{pointsLabel}</Text>
            <Ionicons name="chevron-forward" size={18} color="#C7C7CC" style={styles.summaryChevron} />
          </TouchableOpacity>
        </>
      ) : null}
    </View>
  );
}

function PromoCarousel({
  onPromoPress,
  slides,
  promoCta,
}: {
  onPromoPress: (slideIndex: number) => void;
  slides: ReadonlyArray<{ tag: string; headline: string }>;
  promoCta: string;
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
      {promoMeta.map((meta, index) => {
        const copy = slides[index];
        if (!copy) return null;
        return (
        <TouchableOpacity
          key={meta.id}
          activeOpacity={0.95}
          style={[styles.promoCard, { width: slideW }]}
          onPress={() => onPromoPress(index)}
        >
          <ImageBackground
            source={meta.image}
            style={styles.promoImage}
            imageStyle={styles.promoImageRadius}
            resizeMode="cover"
          >
            <LinearGradient
              colors={meta.overlayColors ?? (["rgba(0,0,0,0.05)", "rgba(0,0,0,0.55)"] as const)}
              style={styles.promoOverlay}
              start={meta.overlayStart ?? { x: 0.5, y: 0 }}
              end={meta.overlayEnd ?? { x: 0.5, y: 1 }}
            >
              <View style={styles.promoTag}>
                <Text style={styles.promoTagText}>{copy.tag}</Text>
              </View>
              <Text style={styles.promoHeadline}>{copy.headline}</Text>
              <View style={styles.promoCta}>
                <Text style={styles.promoCtaText}>{promoCta}</Text>
              </View>
            </LinearGradient>
          </ImageBackground>
        </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

export default function HomeScreen({
  onOpenLogin,
  onOpenExploreServices,
  onOpenBooking,
  onOpenChatList,
  onOpenNotifications,
}: Props) {
  const navigation = useNavigation();
  const { user } = useUser();
  const { refreshMarketplaceRemote } = useMarketplace();
  const { pointsDisplay } = useCPoints();
  const { unreadCount: notificationUnreadCount } = useCustomerNotificationFeed();
  const { mode, isWorkerEnabled } = useAppMode();
  const customerChatUnread = useCustomerHomeChatUnreadDot();
  const workerChatUnread = useWorkerAnyCustomerUnread();
  const showChatUnreadDot = isWorkerEnabled
    ? workerChatUnread || customerChatUnread
    : mode === "worker"
      ? workerChatUnread
      : customerChatUnread;
  const { locale, t } = useLocale();
  const partnerUser = isCastNowPartner(user);
  const { homeServices } = useFavoriteServices();
  const homeCopy = getLocaleCatalog(locale).home;

  const isLoggedIn = !!user?.authUid;
  const [walletBalanceVnd, setWalletBalanceVnd] = useState<number | null>(null);

  const loadWalletBalance = useCallback(async () => {
    const uid = user?.authUid?.trim();
    if (!uid || !isSupabaseConfigured) {
      setWalletBalanceVnd(0);
      return;
    }
    try {
      const s = await getCustomerWalletSummary(uid);
      setWalletBalanceVnd(s.availableBalance);
    } catch {
      setWalletBalanceVnd(0);
    }
  }, [user?.authUid]);

  useFocusEffect(
    useCallback(() => {
      if (!isLoggedIn) {
        setWalletBalanceVnd(null);
        return;
      }
      void loadWalletBalance();
      if (isWorkerEnabled && isSupabaseConfigured) {
        void refreshMarketplaceRemote();
      }
    }, [isLoggedIn, loadWalletBalance, isWorkerEnabled, refreshMarketplaceRemote]),
  );

  const walletBalanceLabel = useMemo(() => {
    if (!isLoggedIn) return t("home.balanceZero");
    if (walletBalanceVnd === null) return t("common.loading");
    return formatHomeWalletVnd(walletBalanceVnd);
  }, [isLoggedIn, walletBalanceVnd, t]);

  const displayName = useMemo(() => {
    if (!user) return t("home.guest");
    const raw =
      user.displayName?.trim() ||
      user.phoneNumber?.trim() ||
      user.email?.trim() ||
      "";
    return raw || t("home.guest");
  }, [user, t]);

  const helloNameLabel = useMemo(
    () => t("home.helloName", { name: displayName }),
    [displayName, t],
  );

  const localizedServices = useMemo(
    () =>
      homeServices.map((item) => {
        const key = item.id as keyof typeof homeCopy.services;
        const title =
          key in homeCopy.services ? homeCopy.services[key] : item.title;
        return { ...item, title };
      }),
    [homeServices, homeCopy.services],
  );

  const localizedRewards = useMemo(
    () =>
      homeCopy.rewards.map((reward, index) => ({
        id: String(index + 1),
        ...reward,
        imageSource: rewardImages[index] ?? rewardImages[0],
      })),
    [homeCopy.rewards],
  );

  const openMemberPoints = () => {
    const tabNav = navigation.getParent();
    (tabNav as { navigate: (name: string, params?: object) => void } | undefined)?.navigate("Account", {
      screen: "MemberInfo",
      params: { entrySource: "home" },
    });
  };

  const openWallet = () => {
    const tabNav = navigation.getParent();
    (tabNav as { navigate: (name: string, params?: object) => void } | undefined)?.navigate("Account", {
      screen: "TPay",
      params: { initialTab: "account" },
    });
  };

  const openChat = () => {
    if (onOpenChatList) {
      onOpenChatList();
      return;
    }
    Alert.alert(t("common.castnow"), t("home.chatSoon"));
  };

  const openNotifications = () => {
    if (onOpenNotifications) {
      onOpenNotifications();
      return;
    }
    Alert.alert(t("common.castnow"), t("notif.customer.screenTitle"));
  };

  const rewardsSoon = () => {
    Alert.alert(t("common.castnow"), t("home.rewardsSoon"));
  };

  const openPartnerRegistration = useCallback(() => {
    const tabNav = navigation.getParent();
    (tabNav as { navigate: (name: string, params?: object) => void } | undefined)?.navigate("Account", {
      screen: "PartnerRegister",
    });
  }, [navigation]);

  const openPartnerWorkSchedule = useCallback(() => {
    const tabNav = navigation.getParent();
    (tabNav as { navigate: (name: string, params?: object) => void } | undefined)?.navigate("Account", {
      screen: "PartnerSchedule",
    });
  }, [navigation]);

  const LOOKBOOK_SERVICE_ID = "3";

  const handlePromoPress = useCallback(
    (slideIndex: number) => {
      if (slideIndex === 1) {
        const svc = castnowServiceById(LOOKBOOK_SERVICE_ID);
        onOpenBooking({
          id: LOOKBOOK_SERVICE_ID,
          title: getServiceTitle(locale, LOOKBOOK_SERVICE_ID, svc?.title ?? "Lookbook"),
        });
        return;
      }
      openPartnerRegistration();
    },
    [locale, onOpenBooking, openPartnerRegistration],
  );

  /** Đối tác đã duyệt: luôn thấy đăng ký ca trên Trang chủ (không phụ thuộc chế độ Khách/Đối tác ở thanh chuyển). */
  const showPartnerShiftSection = isLoggedIn && isWorkerEnabled;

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
              helloNameLabel={helloNameLabel}
              onChatPress={openChat}
              onRegisterPartner={openPartnerRegistration}
              onNotificationsPress={openNotifications}
              notificationUnreadCount={notificationUnreadCount}
              notificationsA11yLabel={t("notif.customer.screenTitle")}
              showChatUnreadDot={showChatUnreadDot}
              showWorkerModeSwitch={!isWorkerEnabled}
            />
            <View style={styles.summaryOverlap}>
              <WalletPointsSummary
                balanceLabel={walletBalanceLabel}
                pointsLabel={
                  partnerUser
                    ? `${pointsDisplay} ${t("member.pointsUnit")}`
                    : t("home.pointsZero")
                }
                onWalletPress={openWallet}
                onPointsPress={partnerUser ? openMemberPoints : undefined}
                showPoints={partnerUser}
                avatarUri={user?.avatarUri?.trim() || undefined}
              />
            </View>
          </>
        ) : (
          <HeaderLoggedOut
            onOpenLogin={onOpenLogin}
            onChatPress={openChat}
            helloLabel={t("home.hello")}
            authCta={t("home.authCta")}
          />
        )}

        <View style={[styles.sectionCard, isLoggedIn ? styles.sectionCardLoggedIn : null]}>
          {showPartnerShiftSection ? (
            <>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>{t("home.shiftRegistrationTitle")}</Text>
                <View style={styles.sectionHeaderRight}>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={openPartnerWorkSchedule}
                    style={styles.viewAllBtn}
                  >
                    <Text style={styles.sectionLink}>{t("home.shiftFullScheduleLink")}</Text>
                  </TouchableOpacity>
                  <Feather name="chevron-right" size={18} color={C.linkTeal} />
                </View>
              </View>
              <View style={styles.shiftPartnerBlock}>
                <Text style={styles.shiftRegistrationSubtitle}>{t("home.shiftRegistrationSubtitle")}</Text>
                <PartnerHomeScheduleEditor />
              </View>
            </>
          ) : (
            <>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>{t("home.categories")}</Text>
                <View style={styles.sectionHeaderRight}>
                  <TouchableOpacity activeOpacity={0.85} onPress={onOpenExploreServices} style={styles.viewAllBtn}>
                    <Text style={styles.sectionLink}>{t("home.viewAll")}</Text>
                  </TouchableOpacity>
                  <Feather name="chevron-right" size={18} color={C.linkTeal} />
                </View>
              </View>

              <View style={styles.servicesGrid}>
                {localizedServices.map((item) => (
                  <CastNowServiceTile
                    key={item.id}
                    item={item}
                    badge="none"
                    onPress={() =>
                      onOpenBooking({
                        id: item.id,
                        title: getServiceTitle(locale, item.id, item.title),
                      })
                    }
                  />
                ))}
              </View>
            </>
          )}
        </View>

        <View style={styles.promoSection}>
          <PromoCarousel
            onPromoPress={handlePromoPress}
            slides={homeCopy.promos}
            promoCta={t("home.promoCta")}
          />
        </View>

        <View style={styles.rewardsWrap}>
          <View style={[styles.sectionHeaderRow, styles.rewardsHeader]}>
            <TouchableOpacity activeOpacity={0.85} style={styles.rewardsTitleRow} onPress={rewardsSoon}>
              <Text style={styles.sectionTitle}>{t("home.rewardsSection")}</Text>
              <Feather name="chevron-right" size={20} color={C.linkTeal} />
            </TouchableOpacity>
          </View>

          <ScrollView
            horizontal
            removeClippedSubviews={Platform.OS === "android"}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.rewardsScrollContent}
          >
            {localizedRewards.map((item) => (
              <TouchableOpacity key={item.id} activeOpacity={0.9} style={styles.rewardCard} onPress={rewardsSoon}>
                <ImageBackground
                  source={item.imageSource}
                  style={styles.rewardImage}
                  imageStyle={styles.rewardImageStyle}
                  resizeMode="cover"
                >
                  <LinearGradient
                    colors={["rgba(0,0,0,0.06)", "rgba(0,0,0,0.38)", "rgba(0,0,0,0.52)"]}
                    start={{ x: 0.5, y: 0 }}
                    end={{ x: 0.5, y: 1 }}
                    style={styles.rewardOverlay}
                  >
                    <Text style={styles.rewardPartner}>{item.partner}</Text>
                    <View style={styles.rewardChip}>
                      <Text style={styles.rewardChipText}>{t("home.cPointsBadge")}</Text>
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
  bellDot: {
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
  summaryHalfFull: {
    flex: 1,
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
  summaryWalletAvatarWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#E2E8F0",
    overflow: "hidden",
  },
  summaryWalletAvatarImg: {
    width: 34,
    height: 34,
    borderRadius: 17,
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
  shiftPartnerBlock: {
    alignItems: "stretch",
    paddingTop: 2,
    paddingBottom: 4,
    gap: 12,
  },
  shiftRegistrationSubtitle: {
    fontSize: 13,
    lineHeight: 19,
    color: "#64748B",
    fontWeight: "600",
    paddingHorizontal: 2,
    marginBottom: -4,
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
