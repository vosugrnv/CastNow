import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import AccountScreen from "../screens/AccountScreen";
import HelpScreen from "../screens/HelpScreen";
import CPointsHistoryScreen from "../screens/CPointsHistoryScreen";
import CPointsHowToScreen from "../screens/CPointsHowToScreen";
import MemberInfoScreen from "../screens/MemberInfoScreen";
import TPayScreen from "../screens/TPayScreen";
import TPayTopUpScreen from "../screens/TPayTopUpScreen";
import BlockedPartnersScreen from "../screens/BlockedPartnersScreen";
import FavoritePartnersScreen from "../screens/FavoritePartnersScreen";
import PartnerApplicationsAdminScreen from "../screens/PartnerApplicationsAdminScreen";
import PartnerRegistrationScreen from "../screens/PartnerRegistrationScreen";
import PersonalProfileScreen from "../screens/PersonalProfileScreen";
import WorkerJobProfileScreen from "../screens/worker/WorkerJobProfileScreen";
import WorkerScheduleScreen from "../screens/worker/WorkerScheduleScreen";
import WorkerServicesScreen from "../screens/worker/WorkerServicesScreen";
import WorkerServiceAreaScreen from "../screens/worker/WorkerServiceAreaScreen";
import WorkerSupportScreen from "../screens/worker/WorkerSupportScreen";
import WorkerPolicyScreen from "../screens/worker/WorkerPolicyScreen";
import PartnerPublicProfileScreen from "../screens/PartnerPublicProfileScreen";
import PromotionsScreen from "../screens/PromotionsScreen";
import LanguageSelectScreen from "../screens/LanguageSelectScreen";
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
      <Stack.Screen name="LanguageSelect">
        {({ navigation }) => (
          <LanguageSelectScreen
            variant="settings"
            onBack={() => navigation.goBack()}
            onContinue={() => navigation.goBack()}
          />
        )}
      </Stack.Screen>
      <Stack.Screen
        name="MemberInfo"
        component={MemberInfoScreen}
        options={({ route }) => ({
          gestureEnabled: route.params?.entrySource !== "home",
        })}
      />
      <Stack.Screen name="CPointsHistory" component={CPointsHistoryScreen} />
      <Stack.Screen name="CPointsHowTo" component={CPointsHowToScreen} />
      <Stack.Screen name="WorkerApp" component={WorkerAppScreen} />
      <Stack.Screen name="PersonalProfile" component={PersonalProfileScreen} />
      <Stack.Screen name="PartnerJobProfile" component={WorkerJobProfileScreen} />
      <Stack.Screen name="PartnerSchedule" component={WorkerScheduleScreen} />
      <Stack.Screen name="PartnerServices" component={WorkerServicesScreen} />
      <Stack.Screen name="PartnerServiceArea" component={WorkerServiceAreaScreen} />
      <Stack.Screen name="PartnerSupport" component={WorkerSupportScreen} />
      <Stack.Screen name="PartnerPolicy" component={WorkerPolicyScreen} />
      <Stack.Screen name="TPay" component={TPayScreen} />
      <Stack.Screen name="TPayTopUp" component={TPayTopUpScreen} />
      <Stack.Screen name="PartnerRegister" component={PartnerRegistrationScreen} />
      <Stack.Screen name="PartnerApplicationsAdmin" component={PartnerApplicationsAdminScreen} />
      <Stack.Screen name="Promotions" component={PromotionsScreen} />
      <Stack.Screen name="FavoritePartners" component={FavoritePartnersScreen} />
      <Stack.Screen name="BlockedPartners" component={BlockedPartnersScreen} />
      <Stack.Screen name="PartnerPublicProfile" component={PartnerPublicProfileScreen} />
    </Stack.Navigator>
  );
}
