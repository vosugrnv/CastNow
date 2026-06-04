import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import WorkerOrdersScreen from "../screens/worker/WorkerOrdersScreen";
import WorkerScheduleScreen from "../screens/worker/WorkerScheduleScreen";
import WorkerSupportScreen from "../screens/worker/WorkerSupportScreen";
import WorkerLeaderboardScreen from "../screens/worker/WorkerLeaderboardScreen";
import WorkerServicesScreen from "../screens/worker/WorkerServicesScreen";
import WorkerServiceAreaScreen from "../screens/worker/WorkerServiceAreaScreen";
import WorkerPolicyScreen from "../screens/worker/WorkerPolicyScreen";
import WorkerOrdersFilterScreen from "../screens/worker/WorkerOrdersFilterScreen";
import WorkerQrCollectScreen from "../screens/worker/WorkerQrCollectScreen";
import WorkerStatementScreen from "../screens/worker/WorkerStatementScreen";
import TPayTopUpScreen from "../screens/TPayTopUpScreen";

import type { WorkerStackParamList } from "./workerStackTypes";

const Stack = createNativeStackNavigator<WorkerStackParamList>();

export default function WorkerRootStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="WorkerOrders" component={WorkerOrdersScreen} />
      <Stack.Screen name="WorkerSchedule" component={WorkerScheduleScreen} />
      <Stack.Screen name="WorkerSupport" component={WorkerSupportScreen} />
      <Stack.Screen name="WorkerLeaderboard" component={WorkerLeaderboardScreen} />
      <Stack.Screen name="WorkerServices" component={WorkerServicesScreen} />
      <Stack.Screen name="WorkerServiceArea" component={WorkerServiceAreaScreen} />
      <Stack.Screen name="WorkerPolicy" component={WorkerPolicyScreen} />
      <Stack.Screen
        name="WorkerOrdersFilter"
        component={WorkerOrdersFilterScreen}
        options={{ presentation: "modal" }}
      />
      <Stack.Screen name="WorkerQrCollect" component={WorkerQrCollectScreen} />
      <Stack.Screen name="WorkerStatement" component={WorkerStatementScreen} />
      <Stack.Screen name="CastNowWalletTopUp" component={TPayTopUpScreen} />
    </Stack.Navigator>
  );
}
