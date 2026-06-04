export type BookingFlowSelection = {
  id: string;
  title: string;
};

export type HomeStackParamList = {
  HomeMain: undefined;
  ExploreServices: undefined;
  BookingFlow: { selectedService?: BookingFlowSelection; editJobId?: string } | undefined;
  ChatList: { openPairKey?: string; jobId?: string; customerId?: string } | undefined;
  /** Khách: `workerId`. Đối tác: `pairKey` (luồng chat casting với khách). */
  ChatRoom: { workerId?: string; pairKey?: string };
  CustomerNotifications: undefined;
};
