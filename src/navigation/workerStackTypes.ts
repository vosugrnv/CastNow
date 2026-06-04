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
  /** Quản lý đơn — màn gốc luồng đối tác (không tab dưới). */
  WorkerOrders: { focusJobId?: string } | undefined;
  WorkerSchedule: undefined;
  WorkerSupport: undefined;
  WorkerLeaderboard: undefined;
  WorkerServices: undefined;
  WorkerServiceArea: undefined;
  WorkerPolicy: undefined;
  WorkerOrdersFilter: { initial?: OrdersFilterValue } | undefined;
  WorkerQrCollect: undefined;
  WorkerStatement: undefined;
  /** Nạp ví CastNow (PayOS) — cùng logic ví khách. */
  CastNowWalletTopUp: { availableBalance?: number } | undefined;
};

export type WorkerStackNavigationProp<RouteName extends keyof WorkerStackParamList> =
  NativeStackNavigationProp<WorkerStackParamList, RouteName>;

export type WorkerStackRouteProp<RouteName extends keyof WorkerStackParamList> = RouteProp<
  WorkerStackParamList,
  RouteName
>;
