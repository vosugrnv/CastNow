import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import CustomerChatListScreen from "../screens/CustomerChatListScreen";
import CustomerChatRoomScreen from "../screens/CustomerChatRoomScreen";
import ExploreServicesScreen from "../screens/ExploreServicesScreen";
import HomeScreen from "../screens/HomeScreen";
import BookingStack from "./BookingStack";

export type BookingFlowSelection = {
  id: string;
  title: string;
};

export type HomeStackParamList = {
  HomeMain: undefined;
  ExploreServices: undefined;
  BookingFlow: { selectedService?: BookingFlowSelection } | undefined;
  ChatList: undefined;
  ChatRoom: { jobId: string; workerId: string };
};

type HomeStackProps = {
  onOpenLogin: () => void;
};

const Stack = createNativeStackNavigator<HomeStackParamList>();

export default function HomeStack({ onOpenLogin }: HomeStackProps) {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false, animation: "slide_from_right" }}>
      <Stack.Screen name="HomeMain">
        {({ navigation }) => (
          <HomeScreen
            onOpenLogin={onOpenLogin}
            onOpenExploreServices={() => navigation.navigate("ExploreServices")}
            onOpenBooking={(selectedService) => navigation.navigate("BookingFlow", { selectedService })}
            onOpenChatList={() => navigation.navigate("ChatList")}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="ExploreServices" component={ExploreServicesScreen} />
      <Stack.Screen name="BookingFlow" component={BookingStack} />
      <Stack.Screen name="ChatList">
        {({ navigation }) => (
          <CustomerChatListScreen
            onBack={() => navigation.goBack()}
            onOpenRoom={(params) => navigation.navigate("ChatRoom", params)}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="ChatRoom">
        {({ navigation, route }) => (
          <CustomerChatRoomScreen
            jobId={route.params.jobId}
            workerId={route.params.workerId}
            onBack={() => navigation.goBack()}
          />
        )}
      </Stack.Screen>
    </Stack.Navigator>
  );
}
