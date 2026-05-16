import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import AccountScreen from "../screens/AccountScreen";
import HelpScreen from "../screens/HelpScreen";
import MemberInfoScreen from "../screens/MemberInfoScreen";
import TPayScreen from "../screens/TPayScreen";
import TPayTopUpScreen from "../screens/TPayTopUpScreen";
import BlockedTaskersScreen from "../screens/BlockedTaskersScreen";
import FavoriteTaskersScreen from "../screens/FavoriteTaskersScreen";
import PartnerApplicationsAdminScreen from "../screens/PartnerApplicationsAdminScreen";
import PartnerRegistrationScreen from "../screens/PartnerRegistrationScreen";
import PersonalProfileScreen from "../screens/PersonalProfileScreen";
import PromotionsScreen from "../screens/PromotionsScreen";
import SettingsScreen from "../screens/SettingsScreen";
import WorkerAppScreen from "../screens/WorkerAppScreen";

import type { AccountStackParamList } from "./accountStackTypes";

export type { AccountStackParamList };

type AccountStackProps = {
  onOpenLogin: () => void;
  onOpenRegister: () => void;
};

const Stack = createNativeStackNavigator<AccountStackParamList>();

export default function AccountStack({ onOpenLogin, onOpenRegister }: AccountStackProps) {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false, animation: "slide_from_right" }}>
      <Stack.Screen name="AccountMain">
        {({ navigation }) => (
          <AccountScreen
            onOpenLogin={onOpenLogin}
            onOpenRegister={onOpenRegister}
            onOpenHelp={() => navigation.navigate("Help")}
            onOpenWorkerApp={() => navigation.navigate("WorkerApp")}
            onOpenMemberInfo={() => navigation.navigate("MemberInfo", { entrySource: "account" })}
            onRegisterPartner={() => navigation.navigate("PartnerRegister")}
            onOpenPartnerApplicationsAdmin={() => navigation.navigate("PartnerApplicationsAdmin")}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="Help" component={HelpScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
      <Stack.Screen
        name="MemberInfo"
        component={MemberInfoScreen}
        options={({ route }) => ({
          gestureEnabled: route.params?.entrySource !== "home",
        })}
      />
      <Stack.Screen name="WorkerApp" component={WorkerAppScreen} />
      <Stack.Screen name="PersonalProfile" component={PersonalProfileScreen} />
      <Stack.Screen name="TPay" component={TPayScreen} />
      <Stack.Screen name="TPayTopUp" component={TPayTopUpScreen} />
      <Stack.Screen name="PartnerRegister" component={PartnerRegistrationScreen} />
      <Stack.Screen name="PartnerApplicationsAdmin" component={PartnerApplicationsAdminScreen} />
      <Stack.Screen name="Promotions" component={PromotionsScreen} />
      <Stack.Screen name="FavoriteTaskers" component={FavoriteTaskersScreen} />
      <Stack.Screen name="BlockedTaskers" component={BlockedTaskersScreen} />
    </Stack.Navigator>
  );
}
