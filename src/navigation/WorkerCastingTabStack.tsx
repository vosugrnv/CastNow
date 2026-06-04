import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import WorkerOrdersScreen from "../screens/worker/WorkerOrdersScreen";
import WorkerOrdersFilterScreen from "../screens/worker/WorkerOrdersFilterScreen";
import TPayTopUpScreen from "../screens/TPayTopUpScreen";
import type { WorkerStackParamList } from "./workerStackTypes";

export type WorkerCastingTabParamList = Pick<
  WorkerStackParamList,
  "WorkerOrders" | "WorkerOrdersFilter" | "CastNowWalletTopUp"
>;

const Stack = createNativeStackNavigator<WorkerCastingTabParamList>();

export type WorkerCastingTabStackProps = {
  /** Khi mở tab từ thông báo — trùng `openJobId` ở tab Activity. */
  workerOrdersParams?: WorkerStackParamList["WorkerOrders"];
  /** Đổi key để stack nhận `initialParams` mới khi deep link đổi job. */
  stackKey: string;
};

/**
 * Quản lý đơn casting trong tab dưới (đối tác), tách khỏi màn Hoạt động của khách.
 */
export default function WorkerCastingTabStack({ workerOrdersParams, stackKey }: WorkerCastingTabStackProps) {
  return (
    <Stack.Navigator key={stackKey || "worker-casting"} screenOptions={{ headerShown: false }}>
      <Stack.Screen name="WorkerOrders" component={WorkerOrdersScreen} initialParams={workerOrdersParams} />
      <Stack.Screen
        name="WorkerOrdersFilter"
        component={WorkerOrdersFilterScreen}
        options={{ presentation: "modal" }}
      />
      <Stack.Screen name="CastNowWalletTopUp" component={TPayTopUpScreen} />
    </Stack.Navigator>
  );
}
