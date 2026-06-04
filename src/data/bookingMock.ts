export type ServiceItem = {
  id: string;
  title: string;
  icon: string;
  priceFrom: string;
  duration: string;
};

export type { AddressItem } from "../types/bookingAddress";

export type JobPostStatus = "pending" | "accepted" | "completed";

export type JobPostItem = {
  id: string;
  title: string;
  titleEn?: string;
  addressLabel: string;
  addressLabelEn?: string;
  addressDetail: string;
  addressDetailEn?: string;
  schedule: string;
  contactLine: string;
  status: JobPostStatus;
  /** Ngân sách casting người đăng ký quỹ (VNĐ) — chỉ để hiển thị */
  budgetTotal: number;
};

export const services: ServiceItem[] = [
  {
    id: "1",
    title: "Chụp lookbook studio",
    icon: "camera-outline",
    priceFrom: "Từ 2.500.000đ / buổi",
    duration: "2 - 4 giờ",
  },
  {
    id: "2",
    title: "Chụp sản phẩm thương mại",
    icon: "cube-outline",
    priceFrom: "Từ 3.200.000đ / set",
    duration: "3 - 6 giờ",
  },
  {
    id: "3",
    title: "Casting on-site có stylist",
    icon: "account-group-outline",
    priceFrom: "Từ 4.500.000đ / ngày",
    duration: "Cả ngày",
  },
  {
    id: "4",
    title: "Chụp sự kiện & BTS",
    icon: "calendar-outline",
    priceFrom: "Từ 5.000.000đ / sự kiện",
    duration: "Theo hợp đồng",
  },
];

/** Ước tính ngân sách từ chuỗi dạng "Từ 2.500.000đ / buổi" — chỉ phục vụ UI đăng tin */
export function estimateBudgetFromServicePriceFrom(priceFrom?: string): number {
  if (!priceFrom?.trim()) return 4_000_000;
  const digits = priceFrom.replace(/\D/g, "");
  const n = parseInt(digits, 10);
  return Number.isFinite(n) && n > 0 ? n : 4_000_000;
}

export const jobPosts: JobPostItem[] = [
  {
    id: "job-001",
    title: "Tuyển 4 mẫu — lookbook thời trang Xuân Hè",
    titleEn: "Casting 4 models — Spring/Summer fashion lookbook",
    addressLabel: "Studio",
    addressLabelEn: "Studio",
    addressDetail: "Tầng 3, 45 Lý Thường Kiệt, Hoàn Kiếm, Hà Nội",
    addressDetailEn: "Floor 3, 45 Ly Thuong Kiet, Hoan Kiem, Hanoi",
    schedule: "16/04/2026 · 09:00",
    contactLine: "Nguyễn Minh Anh - 0912345678",
    status: "pending",
    budgetTotal: 18_000_000,
  },
  {
    id: "job-002",
    title: "Chụp catalogue mỹ phẩm — nền trắng + prop",
    titleEn: "Cosmetic catalog shoot — white background + props",
    addressLabel: "Văn phòng brand",
    addressLabelEn: "Brand office",
    addressDetail: "Tòa Leadvisors, 643 Phạm Văn Đồng, Bắc Từ Liêm, Hà Nội",
    addressDetailEn: "Leadvisors Tower, 643 Pham Van Dong, Bac Tu Liem, Hanoi",
    schedule: "12/04/2026 · 14:30",
    contactLine: "Lê Hoàng Nam - 0988666888",
    status: "accepted",
    budgetTotal: 9_500_000,
  },
  {
    id: "job-003",
    title: "Sự kiện ra mắt sản phẩm — 1 photographer + 1 BTS",
    titleEn: "Product launch event — 1 photographer + 1 BTS",
    addressLabel: "Trung tâm tiệc cưới",
    addressLabelEn: "Wedding event center",
    addressDetail: "Tràng Tiền Plaza, Hoàn Kiếm, Hà Nội",
    addressDetailEn: "Trang Tien Plaza, Hoan Kiem, Hanoi",
    schedule: "02/04/2026 · 18:00",
    contactLine: "Phạm Thu Trang - 0901122334",
    status: "completed",
    budgetTotal: 22_000_000,
  },
];
