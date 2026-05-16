export type ServiceItem = {
  id: string;
  title: string;
  icon: string;
  priceFrom: string;
  duration: string;
};

export type AddressItem = {
  id: string;
  label: string;
  detail: string;
  lat?: number;
  lng?: number;
  isDefault?: boolean;
  contactName?: string;
  phone?: string;
  note?: string;
};

export type TimeSlot = {
  id: string;
  label: string;
  available: boolean;
};

export type WorkerItem = {
  id: string;
  name: string;
  rating: number;
  jobs: number;
  distance: string;
  eta: string;
  price: string;
  skills: string[];
};

export type JobPostStatus = "pending" | "accepted" | "completed";

export type JobPostItem = {
  id: string;
  title: string;
  addressLabel: string;
  addressDetail: string;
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

export const addresses: AddressItem[] = [
  {
    id: "1",
    label: "Studio",
    detail: "Tầng 3, 45 Lý Thường Kiệt, Q. Hoàn Kiếm, Hà Nội",
    lat: 21.0288,
    lng: 105.8502,
    isDefault: true,
    contactName: "Nguyễn Minh Anh",
    phone: "0912345678",
  },
  {
    id: "2",
    label: "Địa điểm ngoại cảnh",
    detail: "Công viên Yên Sở, Hoàng Mai, Hà Nội",
    lat: 21.0037,
    lng: 105.8089,
  },
];

export const dates = ["Hôm nay", "Ngày mai", "Thứ 6", "Thứ 7", "Chủ nhật"];

/** Ước tính ngân sách từ chuỗi dạng "Từ 2.500.000đ / buổi" — chỉ phục vụ UI đăng tin */
export function estimateBudgetFromServicePriceFrom(priceFrom?: string): number {
  if (!priceFrom?.trim()) return 4_000_000;
  const digits = priceFrom.replace(/\D/g, "");
  const n = parseInt(digits, 10);
  return Number.isFinite(n) && n > 0 ? n : 4_000_000;
}

export const timeSlots: TimeSlot[] = [
  { id: "1", label: "08:00 - 09:00", available: true },
  { id: "2", label: "09:00 - 10:00", available: true },
  { id: "3", label: "10:00 - 11:00", available: false },
  { id: "4", label: "13:00 - 14:00", available: true },
  { id: "5", label: "15:00 - 16:00", available: true },
  { id: "6", label: "18:00 - 19:00", available: true },
];

export const workers: WorkerItem[] = [
  {
    id: "1",
    name: "Lê Khánh Ngọc — Photographer",
    rating: 4.9,
    jobs: 238,
    distance: "2.1 km",
    eta: "Có thể bắt đầu trong 24h",
    price: "2.800.000đ / buổi",
    skills: ["Portrait", "Studio flash", "Retouch cơ bản"],
  },
  {
    id: "2",
    name: "Studio 8AM — Ekip 3 người",
    rating: 4.8,
    jobs: 181,
    distance: "3.5 km",
    eta: "Slot trống cuối tuần",
    price: "4.200.000đ / buổi",
    skills: ["Lookbook", "Sản phẩm", "Màu chuẩn brand"],
  },
  {
    id: "3",
    name: "Trần Minh Đức — Freelance",
    rating: 4.7,
    jobs: 142,
    distance: "4.0 km",
    eta: "Đang mở lịch tháng tới",
    price: "2.200.000đ / buổi",
    skills: ["Ngoại cảnh", "Film tone", "Giao file RAW"],
  },
];

export const jobPosts: JobPostItem[] = [
  {
    id: "job-001",
    title: "Tuyển 4 mẫu — lookbook thời trang Xuân Hè",
    addressLabel: "Studio",
    addressDetail: "Tầng 3, 45 Lý Thường Kiệt, Hoàn Kiếm, Hà Nội",
    schedule: "16/04/2026 · 09:00",
    contactLine: "Nguyễn Minh Anh - 0912345678",
    status: "pending",
    budgetTotal: 18_000_000,
  },
  {
    id: "job-002",
    title: "Chụp catalogue mỹ phẩm — nền trắng + prop",
    addressLabel: "Văn phòng brand",
    addressDetail: "Tòa Leadvisors, 643 Phạm Văn Đồng, Bắc Từ Liêm, Hà Nội",
    schedule: "12/04/2026 · 14:30",
    contactLine: "Lê Hoàng Nam - 0988666888",
    status: "accepted",
    budgetTotal: 9_500_000,
  },
  {
    id: "job-003",
    title: "Sự kiện ra mắt sản phẩm — 1 photographer + 1 BTS",
    addressLabel: "Trung tâm tiệc cưới",
    addressDetail: "Tràng Tiền Plaza, Hoàn Kiếm, Hà Nội",
    schedule: "02/04/2026 · 18:00",
    contactLine: "Phạm Thu Trang - 0901122334",
    status: "completed",
    budgetTotal: 22_000_000,
  },
];
