import React from "react";
import { RouteProp, useRoute } from "@react-navigation/native";
import { useMemo } from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import { AddressSelectScreen } from "../screens/booking/AddressSelectScreen";
import { AddAddressScreen } from "../screens/booking/AddAddressScreen";
import { CastingSeekingScreen } from "../screens/booking/CastingSeekingScreen";
import { JobPostPaymentScreen } from "../screens/booking/JobPostPaymentScreen";
import { bookingTheme } from "../theme/bookingTheme";
import type { BookingFlowSelection, HomeStackParamList } from "./homeStackTypes";
import type { AddressItem } from "../types/bookingAddress";
import type { JobPostDraft } from "../types/jobPostDraft";

export type BookingStackParamList = {
  AddressSelect: { selectedService?: BookingFlowSelection; newAddress?: AddressItem; editJobId?: string } | undefined;
  JobPostPayment: { draft: JobPostDraft; editJobId?: string; editPublicCode?: string };
  AddAddress: undefined;
  CastingSeeking: { jobId: string; publicCode?: string };
};

type BookingFlowRoute = RouteProp<HomeStackParamList, "BookingFlow">;

const Stack = createNativeStackNavigator<BookingStackParamList>();

export function BookingStack() {
  const route = useRoute<BookingFlowRoute>();
  const selectedService = route.params?.selectedService;
  const editJobId = route.params?.editJobId?.trim();

  const stackKey = useMemo(() => {
    if (editJobId) return `edit-${editJobId}`;
    if (selectedService?.id) return `new-${selectedService.id}`;
    return "booking";
  }, [editJobId, selectedService?.id]);

  const addressSelectInitialParams = useMemo((): BookingStackParamList["AddressSelect"] => {
    if (editJobId) return { editJobId };
    if (selectedService) return { selectedService };
    return undefined;
  }, [editJobId, selectedService]);

  return (
    <Stack.Navigator
      key={stackKey}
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
        initialParams={addressSelectInitialParams}
      />
      <Stack.Screen name="JobPostPayment" component={JobPostPaymentScreen} />
      <Stack.Screen name="CastingSeeking" component={CastingSeekingScreen} />
      <Stack.Screen name="AddAddress" component={AddAddressScreen} />
    </Stack.Navigator>
  );
}

export default BookingStack;
