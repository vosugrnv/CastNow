import React, { useMemo } from "react";
import {
  Alert,
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type ViewStyle,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { SafeAreaView } from "react-native-safe-area-context";

import { TERMS_OF_USE_URL } from "../constants/legalUrls";
import type { AccountStackParamList } from "../navigation/accountStackTypes";
import { useAppMode } from "../contexts/AppModeContext";
import { useCPoints } from "../contexts/CPointsContext";
import { useLocale } from "../contexts/LocaleContext";
import { useUser } from "../contexts/UserContext";
import { isCastNowPartner } from "../lib/partnerAccess";
import { canOpenBookingFlow } from "../lib/bookingAuthGate";

type PartnerMgmtScreenRoute =
  | "PartnerJobProfile"
  | "PartnerSchedule"
  | "PartnerServices"
  | "PartnerServiceArea"
  | "PartnerSupport"
  | "PartnerPolicy";

type PartnerManageRow =
  | {
      key: "orders";
      kind: "orders";
      label: string;
      icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
      tint: string;
      soft: string;
    }
  | {
      key: PartnerMgmtScreenRoute;
      kind: "screen";
      route: PartnerMgmtScreenRoute;
      label: string;
      icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
      tint: string;
      soft: string;
    };

type AccountMenuId =
  | "personalProfile"
  | "savedAddresses"
  | "transactionHistory"
  | "myPromotions"
  | "favoritePartners"
  | "blockedList"
  | "wallet"
  | "cpoints"
  | "packages"
  | "invite"
  | "help"
  | "settings"
  | "about";

type AccountScreenProps = {
  onOpenLogin: () => void;
  onOpenRegister: () => void;
  onOpenHelp?: () => void;
  onOpenMemberInfo?: () => void;
  /** Khi user chưa là đối tác và chọn «Quản lý đơn casting» — mở luồng đăng ký */
  onRegisterPartner?: () => void;
  /** Admin: màn duyệt đơn Partner */
  onOpenPartnerApplicationsAdmin?: () => void;
};

type MenuItem = {
  id: AccountMenuId;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
};

/** Palette: cam ấm CastNow, nền nhóm xám nhẹ, chữ đậm nhưng không “gắt”. */
import { castnowCustomer as C } from "../theme/customerTheme";

const iosShadow = {
  shadowColor: "#000",
  shadowOpacity: 0.07,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 6 },
};
const cardShadow = Platform.select<ViewStyle>({
  ios: iosShadow,
  android: { elevation: 3 },
});

const accountMenuLoggedIn: MenuItem[] = [
  { id: "personalProfile", icon: "account-outline" },
  { id: "savedAddresses", icon: "map-marker-outline" },
  { id: "transactionHistory", icon: "history" },
  { id: "myPromotions", icon: "gift-outline" },
  { id: "favoritePartners", icon: "account-heart-outline" },
  { id: "blockedList", icon: "card-account-phone-outline" },
];

const utilities: MenuItem[] = [
  { id: "wallet", icon: "wallet-outline" },
  { id: "cpoints", icon: "medal-outline" },
  { id: "packages", icon: "ticket-percent-outline" },
  { id: "invite", icon: "heart-outline" },
];

const supports: MenuItem[] = [
  { id: "help", icon: "help-circle-outline" },
  { id: "settings", icon: "cog-outline" },
  { id: "about", icon: "information-outline" },
];

function SectionItem({
  item,
  label,
  onPress,
  chevronTint,
}: {
  item: MenuItem;
  label: string;
  onPress?: () => void;
  chevronTint?: string;
}) {
  const chevronColor = chevronTint ?? C.chevron;
  const row = (
    <>
      <View style={styles.sectionItemLeft}>
        <View style={styles.sectionIconWrap}>
          <MaterialCommunityIcons name={item.icon} size={21} color={C.iconTint} />
        </View>
        <Text style={styles.sectionItemText}>{label}</Text>
      </View>
      <Ionicons name="chevron-forward" size={17} color={chevronColor} />
    </>
  );

  if (onPress) {
    return (
      <Pressable
        style={({ pressed }) => [styles.sectionItem, pressed && styles.sectionItemPressed]}
        onPress={onPress}
        android_ripple={{ color: "rgba(0,0,0,0.06)" }}
      >
        {row}
      </Pressable>
    );
  }

  return <View style={styles.sectionItem}>{row}</View>;
}

function MenuGroup({
  items,
  labelFor,
  chevronTint,
  onItemPress,
}: {
  items: MenuItem[];
  labelFor: (item: MenuItem) => string;
  chevronTint?: string;
  onItemPress?: (item: MenuItem) => void;
}) {
  return (
    <View style={[styles.groupCard, cardShadow]}>
      {items.map((item, index) => (
        <View key={item.id}>
          <SectionItem
            item={item}
            label={labelFor(item)}
            chevronTint={chevronTint}
            onPress={onItemPress ? () => onItemPress(item) : undefined}
          />
          {index < items.length - 1 ? <View style={styles.separator} /> : null}
        </View>
      ))}
    </View>
  );
}

function FeedbackBubble({ emoji }: { emoji: string }) {
  return (
    <View style={styles.feedbackBubbleOuter}>
      <View style={styles.feedbackBubbleInner}>
        <Text style={styles.feedbackBubbleEmoji} allowFontScaling={false}>
          {emoji}
        </Text>
      </View>
    </View>
  );
}

export default function AccountScreen({
  onOpenLogin,
  onOpenRegister,
  onOpenHelp,
  onOpenMemberInfo,
  onRegisterPartner,
  onOpenPartnerApplicationsAdmin,
}: AccountScreenProps) {
  const { user, logout } = useUser();
  const { t } = useLocale();
  const { requestWorkerMode } = useAppMode();
  const { tier } = useCPoints();
  const navigation = useNavigation<NativeStackNavigationProp<AccountStackParamList>>();
  const menuLabel = (item: MenuItem) => t(`account.menu.${item.id}`);
  const partnerUser = isCastNowPartner(user);

  const partnerManageRows: PartnerManageRow[] = useMemo(() => {
    const ordersRow: PartnerManageRow = {
      key: "orders",
      kind: "orders",
      label: t("account.menu.castingOrders"),
      icon: "clipboard-text-outline",
      tint: "#0D9488",
      soft: "#CCFBF1",
    };
    if (!partnerUser) return [ordersRow];
    const extra: PartnerManageRow[] = [
      {
        key: "PartnerJobProfile",
        kind: "screen",
        route: "PartnerJobProfile",
        icon: "card-account-details-outline",
        tint: "#0D9488",
        soft: "#CCFBF1",
        label: t("profile.partnerLabelWorkProfile"),
      },
      {
        key: "PartnerSchedule",
        kind: "screen",
        route: "PartnerSchedule",
        icon: "calendar-clock",
        tint: "#6366F1",
        soft: "#E0E7FF",
        label: t("profile.partnerLabelSchedule"),
      },
      {
        key: "PartnerServices",
        kind: "screen",
        route: "PartnerServices",
        icon: "toolbox-outline",
        tint: "#6366F1",
        soft: "#EEF2FF",
        label: t("worker.profile.menuServices"),
      },
      {
        key: "PartnerServiceArea",
        kind: "screen",
        route: "PartnerServiceArea",
        icon: "map-marker-outline",
        tint: "#EA580C",
        soft: "#FFEDD5",
        label: t("profile.partnerLabelWorkArea"),
      },
      {
        key: "PartnerSupport",
        kind: "screen",
        route: "PartnerSupport",
        icon: "headset",
        tint: "#8B5CF6",
        soft: "#EDE9FE",
        label: t("worker.profile.menuSupport"),
      },
      {
        key: "PartnerPolicy",
        kind: "screen",
        route: "PartnerPolicy",
        icon: "file-document-outline",
        tint: "#64748B",
        soft: "#E2E8F0",
        label: t("worker.profile.menuPolicy"),
      },
    ];
    return [ordersRow, ...extra];
  }, [partnerUser, t]);

  const onPartnerManageRow = (row: PartnerManageRow) => {
    if (row.kind === "orders") {
      if (partnerUser) {
        /** Một nguồn quản lý đơn: tab Activity (`WorkerCastingTabStack`), không nhúng `WorkerApp`. */
        const tabNav = navigation.getParent();
        (tabNav as { navigate: (name: string, params?: object) => void } | undefined)?.navigate("Activity");
      } else {
        void requestWorkerMode({ onRegisterPartner });
      }
      return;
    }
    navigation.navigate(row.route);
  };

  const accountMenuWithoutProfile = useMemo(
    () => accountMenuLoggedIn.filter((i) => i.id !== "personalProfile"),
    [],
  );

  const displayName = useMemo(() => {
    if (!user) return "";
    const raw =
      user.displayName?.trim() ||
      user.phoneNumber?.trim() ||
      user.email?.trim() ||
      "";
    return raw || t("account.guest");
  }, [user, t]);

  const isLoggedIn = !!user?.authUid;

  const tierLabelMap = {
    member: t("member.tierMember"),
    silver: t("member.tierSilver"),
    gold: t("member.tierGold"),
    platinum: t("member.tierPlatinum"),
  } as const;
  const membershipLabel = user?.isVipMember
    ? t("misc.vipMember")
    : partnerUser
      ? tierLabelMap[tier]
      : t("misc.memberTier");

  const comingSoon = () => {
    Alert.alert(t("common.castnow"), t("account.comingSoon"));
  };

  const openSavedAddresses = () => {
    if (!canOpenBookingFlow(user)) {
      onOpenLogin();
      return;
    }
    const tabNav = navigation.getParent();
    (tabNav as { navigate: (name: string, params?: object) => void } | undefined)?.navigate("Home", {
      screen: "BookingFlow",
      params: {
        screen: "AddressSelect",
        params: {},
      },
    });
  };

  const handleLoggedInMenuItem = (item: MenuItem) => {
    if (item.id === "personalProfile") {
      navigation.navigate("PersonalProfile");
      return;
    }
    if (item.id === "savedAddresses") {
      openSavedAddresses();
      return;
    }
    if (item.id === "transactionHistory") {
      navigation.navigate("TPay", { initialTab: "history" });
      return;
    }
    if (item.id === "myPromotions") {
      navigation.navigate("Promotions");
      return;
    }
    if (item.id === "favoritePartners") {
      navigation.navigate("FavoritePartners");
      return;
    }
    if (item.id === "blockedList") {
      navigation.navigate("BlockedPartners");
      return;
    }
    comingSoon();
  };

  const handleUtilityItem = (item: MenuItem) => {
    if (item.id === "wallet") {
      navigation.navigate("TPay", { initialTab: "account" });
      return;
    }
    if (item.id === "cpoints") {
      navigation.navigate("MemberInfo", { entrySource: "account" });
      return;
    }
    comingSoon();
  };

  const handleSupportItem = (item: MenuItem) => {
    if (item.id === "help") {
      onOpenHelp?.();
      return;
    }
    if (item.id === "settings") {
      navigation.navigate("Settings");
      return;
    }
    if (item.id === "about") {
      const url = TERMS_OF_USE_URL;
      if (url) {
        Linking.openURL(url).catch(() => Alert.alert(t("common.castnow"), t("account.linkError")));
      } else {
        Alert.alert(t("account.aboutTitle"), t("account.aboutMsg"));
      }
      return;
    }
    comingSoon();
  };

  const confirmLogout = () => {
    Alert.alert(t("account.logoutTitle"), t("account.logoutMsg"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("settings.logout"),
        style: "destructive",
        onPress: () => {
          logout().catch(() => {});
        },
      },
    ]);
  };

  if (!isLoggedIn) {
    return (
      <SafeAreaView style={styles.safeCanvas} edges={["top"]}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <Text style={styles.screenTitle}>{t("account.screenTitle")}</Text>

          <View style={[styles.authCard, cardShadow]}>
            <View style={styles.authIllustrationWrap}>
              <LinearGradient colors={["#FFF5EC", "#FFFFFF"]} style={styles.authIllustration}>
                <MaterialCommunityIcons name="account-circle-outline" size={46} color="#D1D5DB" />
              </LinearGradient>
            </View>

            <Text style={styles.authTitle}>{t("account.notLoggedInTitle")}</Text>
            <Text style={styles.authSubtitle}>{t("account.notLoggedInSub")}</Text>

            <View style={styles.authButtonsRow}>
              <TouchableOpacity activeOpacity={0.92} style={styles.registerBtn} onPress={onOpenRegister}>
                <Text style={styles.registerBtnText}>{t("account.register")}</Text>
              </TouchableOpacity>

              <TouchableOpacity activeOpacity={0.92} style={styles.loginBtn} onPress={onOpenLogin}>
                <Text style={styles.loginBtnText}>{t("account.login")}</Text>
              </TouchableOpacity>
            </View>
          </View>

          <Text style={styles.sectionHeading}>{t("account.sectionUtilities")}</Text>
          <MenuGroup
            items={utilities.filter((item) => item.id === "wallet")}
            labelFor={menuLabel}
            onItemPress={handleUtilityItem}
          />

          <Text style={styles.sectionHeading}>{t("account.sectionSupport")}</Text>
          <MenuGroup
            items={supports.filter((s) => s.id !== "about")}
            labelFor={menuLabel}
            onItemPress={(item) => {
              if (item.id === "help") onOpenHelp?.();
              else if (item.id === "settings") navigation.navigate("Settings");
              else comingSoon();
            }}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeCanvas} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.screenTitle}>{t("account.screenTitle")}</Text>

        <TouchableOpacity
          style={[styles.profileCard, cardShadow]}
          activeOpacity={0.92}
          onPress={() => navigation.navigate("PersonalProfile")}
          accessibilityRole="button"
          accessibilityLabel={t("account.menu.personalProfile")}
        >
          <View style={styles.profileTop}>
            <View style={styles.avatarRing}>
              <View style={styles.avatarOuter}>
                {user?.avatarUri ? (
                  <Image source={{ uri: user.avatarUri }} style={styles.avatarImage} />
                ) : (
                  <MaterialCommunityIcons name="account" size={38} color="#B0B0B8" />
                )}
              </View>
            </View>
            <View style={styles.profileTextCol}>
              <Text style={styles.profileName} numberOfLines={1}>
                {displayName}
              </Text>
              {partnerUser ? (
                <TouchableOpacity
                  activeOpacity={0.88}
                  onPress={onOpenMemberInfo}
                  disabled={!onOpenMemberInfo}
                  accessibilityRole="button"
                  accessibilityLabel={t("misc.memberA11y")}
                  hitSlop={{ top: 8, bottom: 8, left: 4, right: 8 }}
                >
                  <LinearGradient
                    colors={[C.orange, C.orangeDeep]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.memberBadge}
                  >
                    <Text style={styles.memberBadgeText}>{membershipLabel}</Text>
                  </LinearGradient>
                </TouchableOpacity>
              ) : (
                <View style={styles.memberBadgeStatic}>
                  <Text style={styles.memberBadgeStaticText}>{membershipLabel}</Text>
                </View>
              )}
            </View>
          </View>
        </TouchableOpacity>

        <Text style={[styles.sectionHeading, styles.sectionHeadingAfterCard]}>{t("account.sectionBookings")}</Text>
        <MenuGroup
          items={accountMenuWithoutProfile}
          labelFor={menuLabel}
          chevronTint={C.chevron}
          onItemPress={handleLoggedInMenuItem}
        />

        <Text style={styles.sectionHeading}>{t("account.sectionPartnerManagement")}</Text>
        <View style={[styles.groupCard, cardShadow]}>
          {partnerManageRows.map((row, index) => (
            <View key={row.key}>
              {index > 0 ? <View style={styles.separator} /> : null}
              <Pressable
                style={({ pressed }) => [styles.partnerMgmtRow, pressed && styles.sectionItemPressed]}
                onPress={() => onPartnerManageRow(row)}
                android_ripple={{ color: "rgba(0,0,0,0.06)" }}
                accessibilityRole="button"
                accessibilityLabel={row.label}
              >
                <View style={styles.partnerMgmtRowLeft}>
                  <View style={[styles.partnerMgmtIconWrap, { backgroundColor: row.soft }]}>
                    <MaterialCommunityIcons name={row.icon} size={20} color={row.tint} />
                  </View>
                  <Text style={styles.sectionItemText}>{row.label}</Text>
                </View>
                <Ionicons name="chevron-forward" size={17} color={C.chevron} />
              </Pressable>
            </View>
          ))}
        </View>

        {user?.role === "admin" ? (
          <>
            <Text style={styles.sectionHeading}>{t("account.sectionAdmin")}</Text>
            <View style={[styles.groupCard, cardShadow]}>
              <SectionItem
                item={{ id: "about", icon: "account-check-outline" }}
                label={t("account.partnerAdmin")}
                chevronTint={C.chevron}
                onPress={() => onOpenPartnerApplicationsAdmin?.()}
              />
            </View>
          </>
        ) : null}

        <Text style={styles.sectionHeading}>{t("account.sectionUtilities")}</Text>
        <MenuGroup
          items={utilities.filter((item) => partnerUser || item.id !== "cpoints")}
          labelFor={menuLabel}
          chevronTint={C.chevron}
          onItemPress={handleUtilityItem}
        />

        <Text style={styles.sectionHeading}>{t("account.sectionSupport")}</Text>
        <MenuGroup items={supports} labelFor={menuLabel} chevronTint={C.chevron} onItemPress={handleSupportItem} />

        <LinearGradient
          colors={["#FFF6EE", "#FFEDD9"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.feedbackCard, cardShadow]}
        >
          <View style={styles.feedbackRow}>
            <View style={styles.feedbackTextCol}>
              <Text style={styles.feedbackTitle}>{t("account.feedbackTitle")}</Text>
              <Text style={styles.feedbackBody}>{t("account.feedbackBody")}</Text>
              <TouchableOpacity style={styles.feedbackBtn} activeOpacity={0.9} onPress={comingSoon}>
                <Text style={styles.feedbackBtnText}>{t("account.feedbackSend")}</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.feedbackIllustration}>
              <FeedbackBubble emoji="😊" />
              <View style={styles.feedbackBubbleOverlap}>
                <FeedbackBubble emoji="😮" />
              </View>
              <View style={styles.feedbackBubbleOverlap}>
                <FeedbackBubble emoji="😍" />
              </View>
            </View>
          </View>
        </LinearGradient>

        <TouchableOpacity style={styles.logoutBtn} activeOpacity={0.88} onPress={confirmLogout}>
          <Text style={styles.logoutBtnText}>Đăng xuất</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeCanvas: {
    flex: 1,
    backgroundColor: C.canvas,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 150,
  },
  screenTitle: {
    fontSize: 28,
    fontWeight: "700",
    color: C.text,
    marginBottom: 20,
    letterSpacing: Platform.OS === "ios" ? -0.6 : undefined,
  },

  authCard: {
    backgroundColor: C.card,
    borderRadius: 20,
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 22,
    marginBottom: 4,
  },
  authIllustrationWrap: {
    alignItems: "center",
    marginBottom: 14,
  },
  authIllustration: {
    width: 88,
    height: 88,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,138,0,0.12)",
  },
  authTitle: {
    textAlign: "center",
    fontSize: 17,
    fontWeight: "700",
    color: C.text,
    letterSpacing: -0.2,
  },
  authSubtitle: {
    marginTop: 8,
    textAlign: "center",
    fontSize: 15,
    lineHeight: 21,
    color: C.textMuted,
    fontWeight: "400",
  },
  authButtonsRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 22,
  },
  registerBtn: {
    flex: 1,
    height: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.primarySoft,
    borderWidth: 1,
    borderColor: "rgba(99, 102, 241, 0.35)",
  },
  registerBtnText: {
    color: C.primaryDeep,
    fontSize: 16,
    fontWeight: "700",
  },
  loginBtn: {
    flex: 1,
    height: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.primaryDeep,
  },
  loginBtnText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },

  profileCard: {
    backgroundColor: C.card,
    borderRadius: 20,
    padding: 20,
    marginBottom: 4,
  },
  profileTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  avatarRing: {
    padding: 3,
    borderRadius: 999,
    backgroundColor: "rgba(255,138,0,0.18)",
  },
  avatarOuter: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#EFEFF4",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 3,
    borderColor: "#FFFFFF",
  },
  avatarImage: {
    width: 72,
    height: 72,
    borderRadius: 36,
  },
  profileTextCol: {
    flex: 1,
    gap: 10,
    justifyContent: "center",
    minHeight: 72,
  },
  profileName: {
    fontSize: 21,
    fontWeight: "700",
    color: C.text,
    letterSpacing: Platform.OS === "ios" ? -0.45 : undefined,
  },
  memberBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    ...Platform.select({
      ios: {
        shadowColor: C.orangeDeep,
        shadowOpacity: 0.28,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 3 },
      },
      android: { elevation: 3 },
    }),
  },
  memberBadgeText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  memberBadgeStatic: {
    alignSelf: "flex-start",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "#F3F4F6",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#E5E7EB",
  },
  memberBadgeStaticText: {
    color: C.textMuted,
    fontSize: 12,
    fontWeight: "600",
  },

  sectionHeading: {
    marginTop: 22,
    marginBottom: 10,
    marginLeft: 2,
    fontSize: 16,
    fontWeight: "700",
    color: C.text,
    letterSpacing: Platform.OS === "ios" ? -0.35 : undefined,
  },
  sectionHeadingAfterCard: {
    marginTop: 26,
  },

  groupCard: {
    backgroundColor: C.card,
    borderRadius: 16,
    overflow: "hidden",
  },
  sectionItem: {
    minHeight: 54,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: C.card,
  },
  sectionItemPressed: {
    backgroundColor: "rgba(0,0,0,0.025)",
  },
  sectionItemLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    flex: 1,
    paddingVertical: 4,
  },
  sectionIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.iconBg,
  },
  sectionItemText: {
    fontSize: 16,
    fontWeight: "500",
    color: C.text,
    flexShrink: 1,
    letterSpacing: Platform.OS === "ios" ? -0.24 : undefined,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: C.sep,
    marginLeft: 68,
  },

  partnerMgmtRow: {
    minHeight: 54,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: C.card,
  },
  partnerMgmtRowLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
    paddingVertical: 4,
  },
  partnerMgmtIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },

  feedbackCard: {
    marginTop: 6,
    borderRadius: 18,
    padding: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,138,0,0.15)",
  },
  feedbackRow: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: 12,
  },
  feedbackTextCol: {
    flex: 1,
    gap: 10,
    justifyContent: "center",
    paddingRight: 4,
  },
  feedbackTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: C.orangeDeep,
    letterSpacing: -0.2,
  },
  feedbackBody: {
    fontSize: 13,
    lineHeight: 19,
    color: "#6B6560",
    fontWeight: "400",
  },
  feedbackBtn: {
    alignSelf: "flex-start",
    marginTop: 4,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: C.orange,
    backgroundColor: "rgba(255,255,255,0.85)",
  },
  feedbackBtnText: {
    color: C.orangeDeep,
    fontWeight: "700",
    fontSize: 14,
    letterSpacing: 0.1,
  },
  feedbackIllustration: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    paddingTop: 6,
    paddingRight: 2,
  },
  feedbackBubbleOverlap: {
    marginLeft: -12,
  },
  feedbackBubbleOuter: {
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
  },
  feedbackBubbleInner: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,138,0,0.2)",
  },
  feedbackBubbleEmoji: {
    fontSize: 26,
    lineHeight: 30,
  },

  workerCard: {
    marginTop: 2,
    borderRadius: 16,
    backgroundColor: C.card,
    paddingHorizontal: 16,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(14,165,233,0.12)",
  },
  workerEntryLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  workerIconWrap: {
    marginTop: 1,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#E8F6FC",
    alignItems: "center",
    justifyContent: "center",
  },
  workerTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: C.text,
    letterSpacing: -0.15,
  },
  workerSub: {
    marginTop: 5,
    color: C.textMuted,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "400",
  },

  logoutBtn: {
    marginTop: 28,
    alignItems: "center",
    paddingVertical: 14,
  },
  logoutBtnText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#C93434",
    letterSpacing: 0.1,
  },
});
