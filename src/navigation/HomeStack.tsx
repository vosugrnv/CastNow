import React, { useEffect } from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import type { RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";

import CustomerNotificationsScreen from "../screens/CustomerNotificationsScreen";
import CustomerChatListScreen from "../screens/CustomerChatListScreen";
import CustomerChatRoomScreen from "../screens/CustomerChatRoomScreen";
import ExploreServicesScreen from "../screens/ExploreServicesScreen";
import HomeScreen from "../screens/HomeScreen";
import { WorkerChatRoomContent } from "../screens/worker/WorkerChatRoomScreen";
import BookingStack from "./BookingStack";
import { useUser } from "../contexts/UserContext";
import { canOpenBookingFlow } from "../lib/bookingAuthGate";

export type { BookingFlowSelection, HomeStackParamList } from "./homeStackTypes";
import type { HomeStackParamList } from "./homeStackTypes";

type HomeStackProps = {
  onOpenLogin: () => void;
};

const Stack = createNativeStackNavigator<HomeStackParamList>();

type ChatRoomNav = NativeStackNavigationProp<HomeStackParamList, "ChatRoom">;
type ChatRoomRoute = RouteProp<HomeStackParamList, "ChatRoom">;
type HomeMainNav = NativeStackNavigationProp<HomeStackParamList, "HomeMain">;

function HomeMainRoute({ navigation, onOpenLogin }: { navigation: HomeMainNav; onOpenLogin: () => void }) {
  const { user } = useUser();
  return (
    <HomeScreen
      onOpenLogin={onOpenLogin}
      onOpenExploreServices={() => navigation.navigate("ExploreServices")}
      onOpenBooking={(selectedService) => {
        if (!canOpenBookingFlow(user)) {
          onOpenLogin();
          return;
        }
        navigation.navigate("BookingFlow", { selectedService });
      }}
      onOpenChatList={() => navigation.navigate("ChatList")}
      onOpenNotifications={() => navigation.navigate("CustomerNotifications")}
    />
  );
}

function HomeChatRoomGate({
  navigation,
  route,
}: {
  navigation: ChatRoomNav;
  route: ChatRoomRoute;
}) {
  const pk = route.params?.pairKey?.trim() ?? "";
  const wid = route.params?.workerId?.trim() ?? "";

  useEffect(() => {
    if (!pk && !wid) {
      if (navigation.canGoBack()) {
        navigation.goBack();
      }
    }
  }, [pk, wid, navigation]);

  const handleRoomBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    }
  };

  if (pk) {
    return <WorkerChatRoomContent pairKey={pk} onBack={handleRoomBack} />;
  }
  if (wid) {
    return <CustomerChatRoomScreen workerId={wid} onBack={handleRoomBack} />;
  }
  return null;
}

export default function HomeStack({ onOpenLogin }: HomeStackProps) {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false, animation: "slide_from_right" }}>
      <Stack.Screen name="HomeMain">
        {({ navigation }) => <HomeMainRoute navigation={navigation} onOpenLogin={onOpenLogin} />}
      </Stack.Screen>
      <Stack.Screen name="ExploreServices" component={ExploreServicesScreen} />
      <Stack.Screen name="BookingFlow" component={BookingStack} />
      <Stack.Screen name="ChatList">
        {({ navigation, route }) => (
          <CustomerChatListScreen
            route={route}
            navigation={navigation}
            onBack={() => {
              if (navigation.canGoBack()) navigation.goBack();
            }}
            onOpenRoom={(params) => navigation.navigate("ChatRoom", params)}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="ChatRoom">
        {({ navigation, route }) => <HomeChatRoomGate navigation={navigation} route={route} />}
      </Stack.Screen>
      <Stack.Screen name="CustomerNotifications" component={CustomerNotificationsScreen} />
    </Stack.Navigator>
  );
}
