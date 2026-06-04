import type { NavigatorScreenParams } from "@react-navigation/native";

import type { AccountStackParamList } from "./accountStackTypes";
import type { HomeStackParamList } from "./homeStackTypes";

export type CustomerTabsParamList = {
  Home: NavigatorScreenParams<HomeStackParamList> | undefined;
  Activity: { openJobId?: string } | undefined;
  Assistant: undefined;
  Community: undefined;
  Account: NavigatorScreenParams<AccountStackParamList>;
};
