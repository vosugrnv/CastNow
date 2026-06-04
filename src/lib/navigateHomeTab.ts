import { CommonActions } from "@react-navigation/native";

import {
  rootNavigateHomeToChatList as rootNavChatList,
  rootNavigateHomeToChatRoom as rootNavChatRoom,
} from "../navigation/rootNavigationRef";

/** Navigator có `routeNames` gồm các tab dưới cùng (Home, Activity, …). */
type NavLike = {
  getParent?: () => NavLike | undefined;
  getState?: () => { routeNames?: string[] } | undefined;
  dispatch?: (action: ReturnType<typeof CommonActions.navigate>) => void;
};

function findBottomTabNavigator(start: NavLike | undefined): NavLike | null {
  let nav: NavLike | undefined = start;
  for (let i = 0; i < 12 && nav; i += 1) {
    const names = nav.getState?.()?.routeNames;
    if (names?.includes("Home") && names?.includes("Account")) {
      return nav;
    }
    nav = nav.getParent?.();
  }
  return null;
}

/** Chuyển sang tab Trang chủ → màn danh sách chat (một nơi duy nhất cho khách & đối tác). */
export function navigateHomeToChatList(
  startNav: NavLike | undefined,
  listParams?: { openPairKey?: string; jobId?: string; customerId?: string },
): void {
  if (rootNavChatList(listParams)) return;

  const tab = findBottomTabNavigator(startNav);
  if (!tab?.dispatch) return;
  tab.dispatch(
    CommonActions.navigate({
      name: "Home",
      params: { screen: "ChatList", params: listParams ?? {} },
    }),
  );
}

/** Tab Trang chủ → phòng chat (khách: workerId, đối tác: pairKey). */
export function navigateHomeToChatRoom(
  startNav: NavLike | undefined,
  params: { workerId?: string; pairKey?: string },
): void {
  if (rootNavChatRoom(params)) return;

  const tab = findBottomTabNavigator(startNav);
  if (!tab?.dispatch) return;
  tab.dispatch(
    CommonActions.navigate({
      name: "Home",
      params: { screen: "ChatRoom", params },
    }),
  );
}
