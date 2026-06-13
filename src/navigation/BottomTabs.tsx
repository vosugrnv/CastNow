import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { getFocusedRouteNameFromRoute } from "@react-navigation/native";

import CustomBottomTabBar from "../components/CustomBottomTabBar";
import ActivityTabScreen from "../screens/ActivityTabScreen";
import CommunityScreen from "../screens/CommunityScreen";
import AccountStack from "./AccountStack";
import HomeStack from "./HomeStack";
import AIAssistantScreen from "../screens/AIAssistantScreen";
import { useUser } from "../contexts/UserContext";
import { canOpenBookingFlow } from "../lib/bookingAuthGate";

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
  const { user } = useUser();
  accountStackTabCallbacksRef.onOpenLogin = onOpenAccountLogin;
  accountStackTabCallbacksRef.onOpenRegister = onOpenAccountRegister;
  const homeTabOptions = ({ route }: { route: any }) => {
    const focusedRoute = getFocusedRouteNameFromRoute(route) ?? "HomeMain";
    const shouldHideTabBar =
      focusedRoute === "BookingFlow" ||
      focusedRoute === "AddressSelect" ||
      focusedRoute === "AddAddress" ||
      focusedRoute === "JobPostPayment" ||
      focusedRoute === "CastingSeeking" ||
      focusedRoute === "ExploreServices" ||
      focusedRoute === "ChatList" ||
      focusedRoute === "ChatRoom" ||
      focusedRoute === "CustomerNotifications";

    return {
      headerShown: false,
      tabBarStyle: shouldHideTabBar ? { display: "none" as const } : undefined,
    };
  };

  const accountTabOptions = ({ route }: { route: any }) => {
    const focusedRoute = getFocusedRouteNameFromRoute(route) ?? "AccountMain";
    const shouldHideTabBar =
      focusedRoute === "Help" ||
      focusedRoute === "MemberInfo" ||
      focusedRoute === "CPointsHistory" ||
      focusedRoute === "CPointsHowTo" ||
      focusedRoute === "PersonalProfile" ||
      focusedRoute === "PartnerJobProfile" ||
      focusedRoute === "PartnerSchedule" ||
      focusedRoute === "PartnerServices" ||
      focusedRoute === "PartnerServiceArea" ||
      focusedRoute === "PartnerSupport" ||
      focusedRoute === "TPay" ||
      focusedRoute === "TPayTopUp" ||
      focusedRoute === "PartnerRegister" ||
      focusedRoute === "PartnerApplicationsAdmin" ||
      focusedRoute === "Promotions" ||
      focusedRoute === "FavoritePartners" ||
      focusedRoute === "BlockedPartners" ||
      focusedRoute === "PartnerPublicProfile" ||
      focusedRoute === "Settings" ||
      focusedRoute === "LanguageSelect";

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
      <Tab.Screen
        name="Activity"
        component={ActivityTabScreen}
        options={{
          /** Rời tab → về root stack casting (bổ sung khi scene Activity vẫn giữ state). */
          popToTopOnBlur: true,
        }}
      />
      <Tab.Screen name="Assistant">
        {({ navigation }) => (
          <AIAssistantScreen
            onOpenBooking={() => {
              if (!canOpenBookingFlow(user)) {
                onOpenHomeLogin();
                return;
              }
              navigation.navigate("Home", {
                screen: "BookingFlow",
              });
            }}
          />
        )}
      </Tab.Screen>
      <Tab.Screen name="Community" component={CommunityScreen} />
      <Tab.Screen name="Account" component={AccountStackTabScreen} options={accountTabOptions} />
    </Tab.Navigator>
  );
}
