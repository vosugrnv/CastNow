import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RouteProp } from "@react-navigation/native";

export type OrdersFilterValue = {
  city?: string;
  service?: string;
  minBudget?: number;
  maxBudget?: number;
  scheduleWindow?: "any" | "today" | "tomorrow" | "thisWeek";
  onlyOnline?: boolean;
};

export type WorkerStackParamList = {
  WorkerTabsRoot: undefined;
  WorkerSchedule: undefined;
  WorkerTraining: undefined;
  WorkerSupport: undefined;
  WorkerLeaderboard: undefined;
  WorkerJobProfile: undefined;
  WorkerServices: undefined;
  WorkerServiceArea: undefined;
  WorkerPolicy: undefined;
  WorkerSettings: undefined;
  WorkerOrdersFilter: { initial?: OrdersFilterValue } | undefined;
  WorkerQrCollect: undefined;
  WorkerStatement: undefined;
};

export type WorkerStackNavigationProp<RouteName extends keyof WorkerStackParamList> =
  NativeStackNavigationProp<WorkerStackParamList, RouteName>;

export type WorkerStackRouteProp<RouteName extends keyof WorkerStackParamList> = RouteProp<
  WorkerStackParamList,
  RouteName
>;
