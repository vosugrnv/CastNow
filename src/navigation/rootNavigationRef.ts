import { createNavigationContainerRef } from "@react-navigation/native";

import type { CustomerTabsParamList } from "./customerTabsTypes";

/** Ref tới `BottomTabs` — luôn có `Home` / `Account` / `Activity` / … */
export const rootNavigationRef = createNavigationContainerRef<CustomerTabsParamList>();

export function rootNavigateHomeToChatList(
  listParams?: { openPairKey?: string; jobId?: string; customerId?: string },
): boolean {
  if (!rootNavigationRef.isReady()) return false;
  rootNavigationRef.navigate("Home", {
    screen: "ChatList",
    params: listParams ?? {},
  });
  return true;
}

export function rootNavigateHomeToChatRoom(params: {
  workerId?: string;
  pairKey?: string;
}): boolean {
  if (!rootNavigationRef.isReady()) return false;
  rootNavigationRef.navigate("Home", {
    screen: "ChatRoom",
    params,
  });
  return true;
}
