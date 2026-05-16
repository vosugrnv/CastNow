import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import React from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import WorkerChatScreen from "../screens/worker/WorkerChatScreen";
import WorkerHomeScreen from "../screens/worker/WorkerHomeScreen";
import WorkerOrdersScreen from "../screens/worker/WorkerOrdersScreen";
import WorkerProfileScreen from "../screens/worker/WorkerProfileScreen";
import WorkerWalletScreen from "../screens/worker/WorkerWalletScreen";
import { workerColors as C } from "../theme/workerTheme";

type WorkerTabKey = "WorkerHome" | "WorkerOrders" | "WorkerWallet" | "WorkerChat" | "WorkerProfile";

type WorkerTabParamList = {
  WorkerHome: undefined;
  WorkerOrders: undefined;
  WorkerWallet: undefined;
  WorkerChat: undefined;
  WorkerProfile: undefined;
};

const Tab = createBottomTabNavigator<WorkerTabParamList>();

type TabDef = {
  key: WorkerTabKey;
  label: string;
  center?: boolean;
  icon: (focused: boolean) => React.ReactNode;
};

const tabDefs: TabDef[] = [
  {
    key: "WorkerHome",
    label: "Trang chủ",
    icon: (f) => (
      <Ionicons name={f ? "home" : "home-outline"} size={22} color={f ? C.primary : C.textSubtle} />
    ),
  },
  {
    key: "WorkerOrders",
    label: "Đơn hàng",
    icon: (f) => (
      <MaterialCommunityIcons
        name={f ? "clipboard-list" : "clipboard-list-outline"}
        size={22}
        color={f ? C.primary : C.textSubtle}
      />
    ),
  },
  {
    key: "WorkerWallet",
    label: "Ví",
    center: true,
    icon: (f) => (
      <MaterialCommunityIcons
        name="wallet-outline"
        size={26}
        color={f ? "#FFFFFF" : C.textSubtle}
      />
    ),
  },
  {
    key: "WorkerChat",
    label: "Chat",
    icon: (f) => (
      <Ionicons
        name={f ? "chatbubble-ellipses" : "chatbubble-ellipses-outline"}
        size={22}
        color={f ? C.primary : C.textSubtle}
      />
    ),
  },
  {
    key: "WorkerProfile",
    label: "Hồ sơ",
    icon: (f) => (
      <Ionicons
        name={f ? "person" : "person-outline"}
        size={22}
        color={f ? C.primary : C.textSubtle}
      />
    ),
  },
];

function CustomWorkerTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const activeKey = state.routes[state.index]?.name as WorkerTabKey;
  /** Một lần inset (App.tsx không pad bottom). Thêm vài px cho độ thoáng, không cộng inset hai lần. */
  const bottomPad = Math.max(insets.bottom + (Platform.OS === "ios" ? 4 : 6), Platform.OS === "ios" ? 10 : 12);

  return (
    <View style={[styles.barWrap, { paddingBottom: bottomPad }]}>
      {tabDefs.map((tab) => {
        const focused = activeKey === tab.key;

        const onPress = () => {
          const ev = navigation.emit({
            type: "tabPress",
            target: state.routes.find((r) => r.name === tab.key)?.key,
            canPreventDefault: true,
          });
          if (!focused && !ev.defaultPrevented) {
            navigation.navigate(tab.key);
          }
        };

        if (tab.center) {
          return (
            <Pressable key={tab.key} onPress={onPress} style={styles.centerWrap}>
              <View style={[styles.centerBtn, focused ? styles.centerBtnActive : styles.centerBtnIdle]}>
                {tab.icon(focused)}
              </View>
              <Text style={[styles.centerLabel, focused && styles.centerLabelActive]}>{tab.label}</Text>
            </Pressable>
          );
        }

        return (
          <Pressable key={tab.key} onPress={onPress} style={styles.tab}>
            <View style={[styles.iconBox, focused && styles.iconBoxActive]}>
              {tab.icon(focused)}
            </View>
            <Text style={[styles.label, focused && styles.labelActive]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function WorkerTabs() {
  return (
    <Tab.Navigator
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <CustomWorkerTabBar {...props} />}
    >
      <Tab.Screen name="WorkerHome" component={WorkerHomeScreen} />
      <Tab.Screen name="WorkerOrders" component={WorkerOrdersScreen} />
      <Tab.Screen name="WorkerWallet" component={WorkerWalletScreen} />
      <Tab.Screen name="WorkerChat" component={WorkerChatScreen} />
      <Tab.Screen name="WorkerProfile" component={WorkerProfileScreen} />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  barWrap: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    backgroundColor: C.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 6,
    paddingTop: 10,
    ...Platform.select({
      ios: {
        shadowColor: "#0F172A",
        shadowOpacity: 0.08,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: -4 },
      },
      android: { elevation: 10 },
    }),
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
    paddingBottom: 4,
    minHeight: 52,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  iconBoxActive: { backgroundColor: C.primaryFaint },
  label: {
    marginTop: 2,
    fontSize: 11,
    color: C.textSubtle,
    fontWeight: "700",
  },
  labelActive: { color: C.primary, fontWeight: "800" },

  centerWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-start",
    marginTop: -10,
    paddingBottom: 2,
  },
  centerBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 4,
    borderColor: C.surface,
    ...Platform.select({
      ios: {
        shadowColor: "#0F172A",
        shadowOpacity: 0.12,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 4 },
      },
      android: { elevation: 6 },
    }),
  },
  centerBtnActive: {
    width: 62,
    height: 62,
    borderRadius: 31,
    borderWidth: 5,
    backgroundColor: C.primary,
    ...Platform.select({
      ios: {
        shadowColor: C.primary,
        shadowOpacity: 0.35,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 6 },
      },
      android: { elevation: 10 },
    }),
  },
  centerBtnIdle: {
    backgroundColor: C.surfaceAlt,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.border,
  },
  centerLabel: {
    marginTop: 4,
    fontSize: 11,
    color: C.textSubtle,
    fontWeight: "700",
  },
  centerLabelActive: { color: C.primary, fontWeight: "800" },
});
