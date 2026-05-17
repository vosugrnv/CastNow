import React from "react";
import { RouteProp, useRoute } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import { AddressSelectScreen } from "../screens/booking/AddressSelectScreen";
import { AddAddressScreen } from "../screens/booking/AddAddressScreen";
import { BookingConfirmScreen } from "../screens/booking/BookingConfirmScreen";
import { BookingSuccessScreen } from "../screens/booking/BookingSuccessScreen";
import { ScheduleSelectScreen } from "../screens/booking/ScheduleSelectScreen";
import { WorkerListScreen } from "../screens/booking/WorkerListScreen";
import { bookingTheme } from "../theme/bookingTheme";
import type { BookingFlowSelection } from "./HomeStack";
import type { AddressItem } from "../types/bookingAddress";

export type BookingStackParamList = {
  AddressSelect: { selectedService?: BookingFlowSelection; newAddress?: AddressItem } | undefined;
  AddAddress: undefined;
  ScheduleSelect: undefined;
  WorkerList: undefined;
  BookingConfirm: undefined;
  BookingSuccess: undefined;
};

type BookingFlowRoute = RouteProp<{ BookingFlow: { selectedService?: BookingFlowSelection } | undefined }, "BookingFlow">;

const Stack = createNativeStackNavigator<BookingStackParamList>();

export function BookingStack() {
  const route = useRoute<BookingFlowRoute>();
  const selectedService = route.params?.selectedService;

  return (
    <Stack.Navigator
      initialRouteName="AddressSelect"
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: bookingTheme.colors.background },
        animation: "slide_from_right",
      }}
    >
      <Stack.Screen
        name="AddressSelect"
        component={AddressSelectScreen}
        initialParams={selectedService ? { selectedService } : undefined}
      />
      <Stack.Screen name="AddAddress" component={AddAddressScreen} />
      <Stack.Screen name="ScheduleSelect" component={ScheduleSelectScreen} />
      <Stack.Screen name="WorkerList" component={WorkerListScreen} />
      <Stack.Screen name="BookingConfirm" component={BookingConfirmScreen} />
      <Stack.Screen name="BookingSuccess" component={BookingSuccessScreen} />
    </Stack.Navigator>
  );
}

export default BookingStack;
