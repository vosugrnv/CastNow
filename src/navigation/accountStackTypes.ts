export type MemberInfoEntrySource = "home" | "account";

export type TPayInitialTab = "account" | "cards" | "history";

export type AccountStackParamList = {
  AccountMain: undefined;
  Help: undefined;
  Settings: undefined;
  LanguageSelect: undefined;
  WorkerApp: undefined;
  MemberInfo: { entrySource?: MemberInfoEntrySource } | undefined;
  CPointsHistory: undefined;
  CPointsHowTo: undefined;
  PersonalProfile: undefined;
  /** Hồ sơ công việc casting (tiểu sử, portfolio) — chỉ mở từ Hồ sơ (tab Tài khoản). */
  PartnerJobProfile: undefined;
  PartnerSchedule: undefined;
  PartnerServices: undefined;
  PartnerServiceArea: undefined;
  PartnerSupport: undefined;
  PartnerPolicy: undefined;
  TPay: { initialTab?: TPayInitialTab } | undefined;
  /** `availableBalance` chỉ để hiển thị nhanh; màn tự lấy lại số dư khi focus */
  TPayTopUp: { availableBalance?: number } | undefined;
  PartnerRegister: undefined;
  PartnerApplicationsAdmin: undefined;
  Promotions: undefined;
  FavoritePartners: undefined;
  BlockedPartners: undefined;
  /** Hồ sơ công khai đối tác (người đăng tuyển xem từ chào giá). */
  PartnerPublicProfile: {
    workerId: string;
    workerName: string;
    jobId?: string;
    /** Chào giá đang xem — để nút chốt đối tác gọi approve. */
    bidId?: string;
    bidQuoteVnd?: number;
    /** Theo tin casting (mẫu ảnh / NAG) — nhãn nút chốt. */
    providerKind?: "model" | "photographer";
  };
};
