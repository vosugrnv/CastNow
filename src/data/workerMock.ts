export type WorkerOrderStatus = "new" | "confirmed" | "in_progress" | "done";

export type WorkerOrder = {
  id: string;
  customerName: string;
  service: string;
  address: string;
  scheduledAt: string;
  amount: number;
  status: WorkerOrderStatus;
};

export type WorkerConversation = {
  id: string;
  customerName: string;
  lastMessage: string;
  lastTime: string;
  unread: number;
};

export type RevenuePoint = {
  label: string;
  value: number;
};

export const workerRevenue = {
  today: 1250000,
  week: 7380000,
  month: 24350000,
  completionRate: 96,
};

export const revenueTrend: RevenuePoint[] = [
  { label: "T2", value: 860000 },
  { label: "T3", value: 1120000 },
  { label: "T4", value: 970000 },
  { label: "T5", value: 1480000 },
  { label: "T6", value: 1310000 },
  { label: "T7", value: 1650000 },
  { label: "CN", value: 980000 },
];

export const workerOrders: WorkerOrder[] = [
  {
    id: "WO-1024",
    customerName: "Ngọc Mai",
    service: "Dọn dẹp nhà 3 phòng",
    address: "Quận 7, TP.HCM",
    scheduledAt: "Hôm nay, 14:30",
    amount: 420000,
    status: "new",
  },
  {
    id: "WO-1022",
    customerName: "Anh Tuấn",
    service: "Tổng vệ sinh",
    address: "Thủ Đức, TP.HCM",
    scheduledAt: "Hôm nay, 16:00",
    amount: 680000,
    status: "confirmed",
  },
  {
    id: "WO-1018",
    customerName: "Lan Chi",
    service: "Vệ sinh máy lạnh",
    address: "Quận 1, TP.HCM",
    scheduledAt: "Ngày mai, 09:00",
    amount: 350000,
    status: "in_progress",
  },
  {
    id: "WO-1011",
    customerName: "Hoàng Long",
    service: "Dọn dẹp theo giờ",
    address: "Quận 3, TP.HCM",
    scheduledAt: "Hôm qua, 10:30",
    amount: 300000,
    status: "done",
  },
];

export const workerConversations: WorkerConversation[] = [
  {
    id: "c-1",
    customerName: "Ngọc Mai",
    lastMessage: "Chị đến giúp em sớm 15 phút nhé.",
    lastTime: "5 phút",
    unread: 2,
  },
  {
    id: "c-2",
    customerName: "Anh Tuấn",
    lastMessage: "Nhà anh có chỗ đậu xe ở tầng hầm.",
    lastTime: "18 phút",
    unread: 0,
  },
  {
    id: "c-3",
    customerName: "Lan Chi",
    lastMessage: "Mình bắt đầu lúc 9h như lịch nha chị.",
    lastTime: "1 giờ",
    unread: 0,
  },
];
