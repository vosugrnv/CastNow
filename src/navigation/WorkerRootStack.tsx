import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import WorkerTabs from "./WorkerTabs";
import WorkerScheduleScreen from "../screens/worker/WorkerScheduleScreen";
import WorkerTrainingScreen from "../screens/worker/WorkerTrainingScreen";
import WorkerSupportScreen from "../screens/worker/WorkerSupportScreen";
import WorkerLeaderboardScreen from "../screens/worker/WorkerLeaderboardScreen";
import WorkerJobProfileScreen from "../screens/worker/WorkerJobProfileScreen";
import WorkerServicesScreen from "../screens/worker/WorkerServicesScreen";
import WorkerServiceAreaScreen from "../screens/worker/WorkerServiceAreaScreen";
import WorkerPolicyScreen from "../screens/worker/WorkerPolicyScreen";
import WorkerSettingsScreen from "../screens/worker/WorkerSettingsScreen";
import WorkerOrdersFilterScreen from "../screens/worker/WorkerOrdersFilterScreen";
import WorkerQrCollectScreen from "../screens/worker/WorkerQrCollectScreen";
import WorkerStatementScreen from "../screens/worker/WorkerStatementScreen";

import type { WorkerStackParamList } from "./workerStackTypes";

const Stack = createNativeStackNavigator<WorkerStackParamList>();

export default function WorkerRootStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="WorkerTabsRoot" component={WorkerTabs} />
      <Stack.Screen name="WorkerSchedule" component={WorkerScheduleScreen} />
      <Stack.Screen name="WorkerTraining" component={WorkerTrainingScreen} />
      <Stack.Screen name="WorkerSupport" component={WorkerSupportScreen} />
      <Stack.Screen name="WorkerLeaderboard" component={WorkerLeaderboardScreen} />
      <Stack.Screen name="WorkerJobProfile" component={WorkerJobProfileScreen} />
      <Stack.Screen name="WorkerServices" component={WorkerServicesScreen} />
      <Stack.Screen name="WorkerServiceArea" component={WorkerServiceAreaScreen} />
      <Stack.Screen name="WorkerPolicy" component={WorkerPolicyScreen} />
      <Stack.Screen name="WorkerSettings" component={WorkerSettingsScreen} />
      <Stack.Screen
        name="WorkerOrdersFilter"
        component={WorkerOrdersFilterScreen}
        options={{ presentation: "modal" }}
      />
      <Stack.Screen name="WorkerQrCollect" component={WorkerQrCollectScreen} />
      <Stack.Screen name="WorkerStatement" component={WorkerStatementScreen} />
    </Stack.Navigator>
  );
}
