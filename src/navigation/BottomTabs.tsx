import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { getFocusedRouteNameFromRoute } from "@react-navigation/native";

import CustomBottomTabBar from "../components/CustomBottomTabBar";
import ActivityScreen from "../screens/ActivityScreen";
import CommunityScreen from "../screens/CommunityScreen";
import AccountStack from "./AccountStack";
import HomeStack from "./HomeStack";
import AIAssistantScreen from "../screens/AIAssistantScreen";

const Tab = createBottomTabNavigator();

type BottomTabsProps = {
  onOpenHomeLogin: () => void;
  onOpenAccountLogin: () => void;
  onOpenAccountRegister: () => void;
  initialRouteName?: "Home" | "Account";
};

/** `component` ổn định + ref callback: route của tab Account luôn có `state` stack (fullscreen tab ẩn đúng). */
const accountStackTabCallbacksRef = {
  onOpenLogin: () => {},
  onOpenRegister: () => {},
};

const AccountStackTabScreen = function AccountStackTabScreen() {
  const { onOpenLogin, onOpenRegister } = accountStackTabCallbacksRef;
  return <AccountStack onOpenLogin={onOpenLogin} onOpenRegister={onOpenRegister} />;
};

export default function BottomTabs({
  onOpenHomeLogin,
  onOpenAccountLogin,
  onOpenAccountRegister,
  initialRouteName = "Home",
}: BottomTabsProps) {
  accountStackTabCallbacksRef.onOpenLogin = onOpenAccountLogin;
  accountStackTabCallbacksRef.onOpenRegister = onOpenAccountRegister;
  const homeTabOptions = ({ route }: { route: any }) => {
    const focusedRoute = getFocusedRouteNameFromRoute(route) ?? "HomeMain";
    const shouldHideTabBar =
      focusedRoute === "BookingFlow" ||
      focusedRoute === "ExploreServices" ||
      focusedRoute === "ChatList" ||
      focusedRoute === "ChatRoom";

    return {
      headerShown: false,
      tabBarStyle: shouldHideTabBar ? { display: "none" as const } : undefined,
    };
  };

  const accountTabOptions = ({ route }: { route: any }) => {
    const focusedRoute = getFocusedRouteNameFromRoute(route) ?? "AccountMain";
    const shouldHideTabBar =
      focusedRoute === "Help" ||
      focusedRoute === "WorkerApp" ||
      focusedRoute === "MemberInfo" ||
      focusedRoute === "PersonalProfile" ||
      focusedRoute === "TPay" ||
      focusedRoute === "TPayTopUp" ||
      focusedRoute === "PartnerRegister" ||
      focusedRoute === "PartnerApplicationsAdmin" ||
      focusedRoute === "Promotions" ||
      focusedRoute === "FavoriteTaskers" ||
      focusedRoute === "BlockedTaskers" ||
      focusedRoute === "Settings";

    return {
      headerShown: false,
      tabBarStyle: shouldHideTabBar ? { display: "none" as const } : undefined,
    };
  };

  return (
    <Tab.Navigator
      initialRouteName={initialRouteName}
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <CustomBottomTabBar {...props} />}
    >
      <Tab.Screen name="Home" options={homeTabOptions}>
        {() => <HomeStack onOpenLogin={onOpenHomeLogin} />}
      </Tab.Screen>
      <Tab.Screen name="Activity" component={ActivityScreen} />
      <Tab.Screen name="Assistant">
        {({ navigation }) => (
          <AIAssistantScreen
            onOpenBooking={() =>
              navigation.navigate("Home", {
                screen: "BookingFlow",
              })
            }
          />
        )}
      </Tab.Screen>
      <Tab.Screen name="Community" component={CommunityScreen} />
      <Tab.Screen name="Account" component={AccountStackTabScreen} options={accountTabOptions} />
    </Tab.Navigator>
  );
}
