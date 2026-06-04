import type { BookingProviderType } from "../lib/bookingTitles";

export type JobPostDraft = {
  providerKind: BookingProviderType;
  serviceTitle: string;
  /** Tiêu đề EN (tạo sẵn khi đăng tin). */
  serviceTitleEn?: string;
  serviceCategory: string;
  customerName: string;
  customerPhone: string;
  addressLabel: string;
  addressDetail: string;
  lat?: number;
  lng?: number;
  schedule: string;
  extraRequirements: string;
  budgetVnd: number;
};
