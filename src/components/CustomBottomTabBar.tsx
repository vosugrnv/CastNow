import { Feather, Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { getFocusedRouteNameFromRoute, Route } from "@react-navigation/native";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useLocale } from "../contexts/LocaleContext";
import { useAppMode } from "../contexts/AppModeContext";
import { castnowCustomer } from "../theme/customerTheme";

const ACTIVE = castnowCustomer.tabActive;
const ACTIVE_BG = castnowCustomer.tabActiveBg;
const INACTIVE = "#8C93A3";
const BAR_BG = "#FFFFFF";
const CENTER_BG = castnowCustomer.centerFab;

type TabRouteName = "Home" | "Activity" | "Assistant" | "Community" | "Account";

type TabConfig = {
  key: TabRouteName;
  label: string;
  center?: boolean;
  icon: (props: { color: string; size: number }) => React.ReactNode;
  activeIcon?: (props: { color: string; size: number }) => React.ReactNode;
};

const tabMeta: Omit<TabConfig, "label">[] = [
  {
    key: "Home",
    icon: ({ color, size }) => <Ionicons name="home-outline" size={size} color={color} />,
    activeIcon: ({ color, size }) => <Ionicons name="home" size={size} color={color} />,
  },
  {
    key: "Activity",
    icon: ({ color, size }) => <Feather name="clipboard" size={size} color={color} />,
    activeIcon: ({ color, size }) => <Feather name="clipboard" size={size} color={color} />,
  },
  {
    key: "Assistant",
    center: true,
    icon: ({ color, size }) => <Ionicons name="sparkles" size={size} color={color} />,
  },
  {
    key: "Community",
    icon: ({ color, size }) => (
      <MaterialCommunityIcons name="account-group-outline" size={size} color={color} />
    ),
    activeIcon: ({ color, size }) => (
      <MaterialCommunityIcons name="account-group" size={size} color={color} />
    ),
  },
  {
    key: "Account",
    icon: ({ color, size }) => <Ionicons name="person-outline" size={size} color={color} />,
    activeIcon: ({ color, size }) => <Ionicons name="person" size={size} color={color} />,
  },
];

const tabLabelKeys: Record<TabRouteName, string> = {
  Home: "tabs.home",
  Activity: "tabs.activity",
  Assistant: "tabs.assistant",
  Community: "tabs.community",
  Account: "tabs.account",
};

/** Tab ẩn khi stack con đang fullscreen — đồng bộ BottomTabs + không phụ thuộc descriptor.tabBarStyle. */
const ACCOUNT_FULLSCREEN_ROUTES = new Set([
  "Help",
  "MemberInfo",
  "CPointsHistory",
  "CPointsHowTo",
  "PersonalProfile",
  "PartnerJobProfile",
  "PartnerSchedule",
  "PartnerServices",
  "PartnerServiceArea",
  "PartnerSupport",
  "PartnerPolicy",
  "TPay",
  "TPayTopUp",
  "PartnerRegister",
  "PartnerApplicationsAdmin",
  "Promotions",
  "FavoritePartners",
  "BlockedPartners",
  "Settings",
  "LanguageSelect",
]);
const HOME_FULLSCREEN_ROUTES = new Set([
  "BookingFlow",
  "AddressSelect",
  "AddAddress",
  "JobPostPayment",
  "CastingSeeking",
  "ExploreServices",
  "ChatList",
  "ChatRoom",
  "CustomerNotifications",
]);

/** Tab Activity (đối tác): modal / nạp ví — ẩn tab bar giống luồng Account. */
const ACTIVITY_WORKER_FULLSCREEN_ROUTES = new Set(["WorkerOrdersFilter", "CastNowWalletTopUp"]);

/** Lấy tên màn đang focus trong stack lồng nhau (ổn định hơn khi Tab.Screen dùng `component`). */
function deepestFocusedRouteName(route: Route<string> | undefined): string {
  if (!route) return "";
  let r: { state?: { index: number; routes: unknown[] }; name?: string } | undefined = route;
  while (r?.state != null && typeof r.state.index === "number") {
    const next = r.state.routes[r.state.index] as { state?: { index: number; routes: unknown[] }; name?: string } | undefined;
    if (!next) break;
    r = next;
  }
  return typeof r?.name === "string" ? r.name : "";
}

function shouldHideTabBarForRoute(activeRoute: Route<string> | undefined): boolean {
  if (!activeRoute) return false;
  const nestedName =
    deepestFocusedRouteName(activeRoute) || getFocusedRouteNameFromRoute(activeRoute) || "";
  if (activeRoute.name === "Account") {
    return ACCOUNT_FULLSCREEN_ROUTES.has(nestedName);
  }
  if (activeRoute.name === "Home") {
    return HOME_FULLSCREEN_ROUTES.has(nestedName);
  }
  if (activeRoute.name === "Activity") {
    return ACTIVITY_WORKER_FULLSCREEN_ROUTES.has(nestedName);
  }
  return false;
}

export default function CustomBottomTabBar({ state, navigation, descriptors }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { t } = useLocale();
  const { isWorkerEnabled } = useAppMode();
  const tabs: TabConfig[] = tabMeta.map((tab) => {
    const labelKey =
      tab.key === "Activity" && isWorkerEnabled ? "tabs.activityWorker" : tabLabelKeys[tab.key];
    return {
      ...tab,
      label: t(labelKey),
    };
  });
  const activeRoute = state.routes[state.index];
  const activeKey = activeRoute?.key;
  const activeOptions = activeKey ? descriptors[activeKey]?.options : undefined;
  const tabBarStyle = activeOptions?.tabBarStyle;
  const hiddenFromStyle =
    !!tabBarStyle &&
    typeof tabBarStyle === "object" &&
    "display" in tabBarStyle &&
    (tabBarStyle as { display?: string }).display === "none";

  if (hiddenFromStyle || shouldHideTabBarForRoute(activeRoute)) {
    return null;
  }

  const activeTab = state.routes[state.index]?.name as TabRouteName;
  const bottomInset = Math.max(insets.bottom, 10) + 8;

  return (
    <View style={styles.wrapper}>
      <View style={[styles.container, { paddingBottom: bottomInset }]}>
        {tabs.map((tab) => {
          const isFocused = activeTab === tab.key;

          const onPress = () => {
            const targetKey = state.routes.find((route) => route.name === tab.key)?.key;
            const event = navigation.emit({
              type: "tabPress",
              target: targetKey,
              canPreventDefault: true,
            });
            if (event.defaultPrevented) return;

            /** Tab Tài khoản luôn về `AccountMain` — đồng bộ với thói quen «chạm tab = về gốc». */
            if (tab.key === "Account") {
              navigation.navigate("Account", { screen: "AccountMain" });
              return;
            }

            if (!isFocused) {
              navigation.navigate(tab.key);
            }
          };

          if (tab.center) {
            return (
              <TouchableOpacity
                key={tab.key}
                activeOpacity={0.9}
                onPress={onPress}
                style={styles.centerWrap}
              >
                <View style={styles.centerButton}>
                  {tab.icon({ color: "#6366F1", size: 28 })}
                </View>
                <Text style={[styles.label, styles.centerLabel]}>{tab.label}</Text>
              </TouchableOpacity>
            );
          }

          return (
            <TouchableOpacity
              key={tab.key}
              activeOpacity={0.85}
              onPress={onPress}
              style={styles.tab}
            >
              <View style={[styles.iconBox, isFocused && styles.iconBoxActive]}>
                {isFocused && tab.activeIcon
                  ? tab.activeIcon({ color: ACTIVE, size: 22 })
                  : tab.icon({ color: INACTIVE, size: 22 })}
              </View>
              <Text style={[styles.label, isFocused && styles.labelActive]}>{tab.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
  },
  container: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    backgroundColor: BAR_BG,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 6,
    paddingTop: 8,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  iconBoxActive: {
    backgroundColor: ACTIVE_BG,
  },
  label: {
    fontSize: 12,
    color: INACTIVE,
    fontWeight: "600",
    marginTop: 2,
  },
  labelActive: {
    color: ACTIVE,
    fontWeight: "800",
  },
  centerWrap: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: -18,
    flex: 1,
  },
  centerButton: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: CENTER_BG,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 5,
    borderColor: "#FFFFFF",
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 12,
  },
  centerLabel: {
    marginTop: 4,
    color: "#6B7280",
    fontWeight: "700",
  },
});
