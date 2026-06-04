import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import React, { useMemo } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useLocale } from "../contexts/LocaleContext";
import WorkerOrdersScreen from "../screens/worker/WorkerOrdersScreen";
import WorkerProfileScreen from "../screens/worker/WorkerProfileScreen";
import { workerColors as C } from "../theme/workerTheme";

type WorkerTabKey = "WorkerOrders" | "WorkerProfile";

type WorkerTabParamList = {
  WorkerOrders: { focusJobId?: string } | undefined;
  WorkerProfile: undefined;
};

const Tab = createBottomTabNavigator<WorkerTabParamList>();

type TabDef = {
  key: WorkerTabKey;
  label: string;
  icon: (focused: boolean) => React.ReactNode;
};

function CustomWorkerTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { t } = useLocale();
  const activeKey = state.routes[state.index]?.name as WorkerTabKey;

  const tabDefs = useMemo<TabDef[]>(
    () => [
      {
        key: "WorkerOrders",
        label: t("worker.tabs.orders"),
        icon: (f) => (
          <MaterialCommunityIcons
            name={f ? "clipboard-list" : "clipboard-list-outline"}
            size={22}
            color={f ? C.primary : C.textSubtle}
          />
        ),
      },
      {
        key: "WorkerProfile",
        label: t("worker.tabs.profileShort"),
        icon: (f) => (
          <Ionicons name={f ? "person" : "person-outline"} size={22} color={f ? C.primary : C.textSubtle} />
        ),
      },
    ],
    [t],
  );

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

        return (
          <Pressable key={tab.key} onPress={onPress} style={styles.tab}>
            <View style={[styles.iconBox, focused && styles.iconBoxActive]}>{tab.icon(focused)}</View>
            <Text style={[styles.label, focused && styles.labelActive]} numberOfLines={1}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function WorkerTabs() {
  return (
    <Tab.Navigator
      initialRouteName="WorkerOrders"
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <CustomWorkerTabBar {...props} />}
    >
      <Tab.Screen name="WorkerOrders" component={WorkerOrdersScreen} />
      <Tab.Screen name="WorkerProfile" component={WorkerProfileScreen} />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  barWrap: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-around",
    backgroundColor: C.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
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
    maxWidth: "50%",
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
});
