export type MemberInfoEntrySource = "home" | "account";

export type TPayInitialTab = "account" | "cards" | "history";

export type AccountStackParamList = {
  AccountMain: undefined;
  Help: undefined;
  Settings: undefined;
  WorkerApp: undefined;
  MemberInfo: { entrySource?: MemberInfoEntrySource } | undefined;
  PersonalProfile: undefined;
  TPay: { initialTab?: TPayInitialTab } | undefined;
  /** `availableBalance` chỉ để hiển thị nhanh; màn tự lấy lại số dư khi focus */
  TPayTopUp: { availableBalance?: number } | undefined;
  PartnerRegister: undefined;
  PartnerApplicationsAdmin: undefined;
  Promotions: undefined;
  FavoriteTaskers: undefined;
  BlockedTaskers: undefined;
};
