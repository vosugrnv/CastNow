import { formatErrorMessage } from "./formatErrorMessage";
import { isSupabaseConfigured, supabase } from "./supabase";

export type WalletTransaction = {
  id: string;
  ownerId: string;
  amount: number;
  feeAmount?: number;
  netAmount?: number;
  txType: string;
  status: string;
  note?: string;
  createdAt: string;
};

export type ChatRoom = {
  id: string;
  bookingId?: string;
  customerId: string;
  workerId: string;
  customerName?: string;
  workerName?: string;
  lastMessage?: string;
  lastMessageAt?: string;
  unreadCount?: number;
  isActive?: boolean;
};

export type ChatMessage = {
  id: string;
  roomId: string;
  senderId: string;
  message: string;
  createdAt: string;
  type?: "text" | "image" | "system";
  isRead?: boolean;
};

export type AdminChatRoom = ChatRoom & {
  messageCount?: number;
};

export type PartnerApplication = {
  id: string;
  status: "none" | "pending" | "approved" | "rejected";
  imageModerationStatus?: "pending" | "approved" | "rejected";
  approvedAt?: string;
};

const safeNow = () => new Date().toISOString();

function isUuid(v: string | undefined | null): boolean {
  if (!v) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
}

type PhonePasswordPayload = {
  phoneNumber: string;
  password: string;
  displayName?: string;
};

function toAppPhone(phoneNumber: string): string {
  const trimmed = phoneNumber.trim();
  if (!trimmed.startsWith("+")) return trimmed.replace(/[^\d]/g, "");

  const digits = trimmed.replace(/\D/g, "");
  if (digits.startsWith("84")) return `0${digits.slice(2)}`;
  return trimmed.replace(/\s/g, "");
}

/** Khi không dùng RPC: 1 SĐT (đã chuẩn hoá) → 1 email Auth cố định (Supabase Auth yêu cầu email). */
function syntheticAuthEmailFromAppPhone(appPhone: string): string {
  const digits = String(appPhone).replace(/\D/g, "");
  return `u${digits}@castnow.phone`;
}

function isPostgrestRpcMissingError(error: { message?: string; code?: string; details?: string } | null): boolean {
  if (!error) return false;
  const blob = `${error.message ?? ""} ${error.details ?? ""}`.toLowerCase();
  if (blob.includes("could not find the function")) return true;
  if (blob.includes("schema cache")) return true;
  if (error.code === "42883") return true;
  if (error.code === "PGRST202") return true;
  return false;
}

async function loadUserProfileAfterAuthSession(userId: string): Promise<Record<string, unknown>> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const row = await getUserProfileByUid(userId);
    if (row) return row;
    await new Promise((resolve) => setTimeout(resolve, 350));
  }
  throw new Error(
    "Đã xác thực nhưng chưa tải được hồ sơ. Trên Supabase hãy chạy migration `014_ensure_handle_new_user_trigger.sql` (trigger auth → profiles) rồi thử lại.",
  );
}

async function signUpWithPhoneViaSupabaseAuth(
  payload: PhonePasswordPayload,
  appPhone: string,
): Promise<Record<string, unknown>> {
  const email = syntheticAuthEmailFromAppPhone(appPhone);
  const { data, error } = await supabase.auth.signUp({
    email,
    password: payload.password,
    options: {
      data: {
        full_name: (payload.displayName ?? "").trim(),
        phone: appPhone,
      },
    },
  });

  if (error) {
    const em = (error.message ?? "").toLowerCase();
    if (em.includes("already been registered") || em.includes("user already registered")) {
      throw new Error("Số điện thoại này đã được đăng ký. Vui lòng đăng nhập.");
    }
    throw normalizeCustomAuthError(error);
  }
  if (!data.user) {
    throw new Error("Không thể tạo tài khoản.");
  }
  if (!data.session) {
    throw new Error(
      "Tài khoản đã tạo nhưng chưa có phiên đăng nhập. Trong Supabase → Authentication → Providers → Email: tắt \"Confirm email\" (khuyến nghị cho dev) hoặc xác nhận email rồi đăng nhập.",
    );
  }

  return loadUserProfileAfterAuthSession(data.user.id);
}

async function signInWithPhoneViaSupabaseAuth(
  appPhone: string,
  password: string,
): Promise<Record<string, unknown> | null> {
  const email = syntheticAuthEmailFromAppPhone(appPhone);
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    const em = (error.message ?? "").toLowerCase();
    if (em.includes("email not confirmed") || em.includes("email_not_confirmed")) {
      throw normalizeCustomAuthError(error);
    }
    return null;
  }
  if (!data.user) return null;
  return loadUserProfileAfterAuthSession(data.user.id);
}

function toUserProfile(data: Record<string, any>) {
  return {
    authUid: data.id,
    email: data.email ?? "",
    phoneNumber: data.phone ?? "",
    createdAt: data.created_at ?? safeNow(),
    displayName: data.full_name ?? "",
    avatarUri: data.avatar_url ?? "",
    role: profileRoleFromUser(data.role),
  };
}

function toUserProfileFromRpc(row: Record<string, any>) {
  const paStatusRaw = row.partner_application_status;
  const partnerApplicationStatus =
    paStatusRaw === "pending" || paStatusRaw === "approved" || paStatusRaw === "rejected"
      ? paStatusRaw
      : ("none" as const);
  return {
    authUid: row.auth_uid,
    email: row.email ?? "",
    phoneNumber: row.phone_number ?? "",
    createdAt: row.created_at ?? safeNow(),
    displayName: row.display_name ?? "",
    avatarUri: row.avatar_url ?? "",
    role: profileRoleFromUser(row.role),
    partnerApplicationId: row.partner_application_id ? String(row.partner_application_id) : undefined,
    partnerApplicationStatus,
    partnerRoleApprovedAt: row.partner_role_approved_at ? String(row.partner_role_approved_at) : undefined,
  };
}

function normalizeCustomAuthError(error: unknown): Error {
  const raw = formatErrorMessage(error);
  const message = raw.toLowerCase();
  if (message.includes("phone_already_registered")) {
    return new Error("Số điện thoại này đã được đăng ký. Vui lòng đăng nhập.");
  }
  if (message.includes("invalid_phone")) {
    return new Error("Số điện thoại không hợp lệ.");
  }
  if (message.includes("password_too_short")) {
    return new Error("Mật khẩu phải có ít nhất 6 ký tự.");
  }
  if (
    message.includes("failed to fetch") ||
    message.includes("network request failed") ||
    message.includes("network error") ||
    message.includes("load failed")
  ) {
    return new Error("Không kết nối được máy chủ. Kiểm tra mạng và URL Supabase trong .env.");
  }
  if (message.includes("jwt") && (message.includes("expired") || message.includes("invalid"))) {
    return new Error("Phiên đăng nhập không hợp lệ. Vui lòng thử lại.");
  }
  if (message.includes("email not confirmed") || message.includes("email_not_confirmed")) {
    return new Error("Email chưa được xác nhận. Trong Supabase → Authentication → tắt xác nhận email (dev) hoặc kiểm tra hộp thư.");
  }
  if (message.includes("invalid login credentials") || message.includes("invalid_credentials")) {
    return new Error("Số điện thoại hoặc mật khẩu không đúng.");
  }
  return new Error(raw);
}

function moneyToNumber(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value === "string") return Number(value) || 0;
  return 0;
}

function profileRoleFromUser(role: unknown): "customer" | "worker" | "admin" {
  if (role === "admin") return "admin";
  if (role === "worker") return "worker";
  return "customer";
}

// ---------------------------
// User/profile auth-ish APIs
// ---------------------------
export async function getUserProfileByUid(uid: string): Promise<Record<string, unknown> | null> {
  const { data, error } = await supabase.rpc("app_get_user_profile", { p_user_id: uid }).maybeSingle();
  if (!error && data) return toUserProfileFromRpc(data as Record<string, any>);

  const fallback = await supabase.from("profiles").select("*").eq("id", uid).maybeSingle();
  if (fallback.error || !fallback.data) return null;
  return toUserProfile(fallback.data);
}

export async function upsertUserProfile(user: Record<string, unknown>): Promise<void> {
  const authUid = String(user.authUid ?? "");
  if (!authUid) return;

  const fullName = String(user.displayName ?? "").trim();
  const emailTrim = user.email != null ? String(user.email).trim() : "";
  const avatarTrim = user.avatarUri != null ? String(user.avatarUri).trim() : "";

  const { error } = await supabase.rpc("app_update_customer_profile", {
    p_user_id: authUid,
    p_full_name: fullName || null,
    p_email: emailTrim || null,
    p_avatar_url: avatarTrim || null,
  });

  if (!error) return;

  const msg = `${error.message ?? ""}`.toLowerCase();
  const missingRpc =
    msg.includes("app_update_customer_profile") ||
    msg.includes("could not find the function") ||
    (error as { code?: string }).code === "42883";

  if (!missingRpc) throw error;

  const { error: legacyError } = await supabase.from("profiles").upsert({
    id: authUid,
    full_name: fullName,
    phone: String(user.phoneNumber ?? ""),
    avatar_url: avatarTrim,
    role:
      user.role === "admin"
        ? "admin"
        : user.role === "worker"
          ? "worker"
          : "customer",
  });
  if (legacyError) throw legacyError;
}

export { uploadUserAvatar } from "./uploadUserAvatar";

export async function signOutUserAccount(): Promise<void> {
  await supabase.auth.signOut();
}

export async function signUpWithPhone(payload: PhonePasswordPayload): Promise<Record<string, unknown>>;
export async function signUpWithPhone(phoneNumber: string, password: string, displayName?: string): Promise<Record<string, unknown>>;
export async function signUpWithPhone(
  payloadOrPhone: PhonePasswordPayload | string,
  passwordArg?: string,
  displayNameArg?: string
) {
  const payload =
    typeof payloadOrPhone === "string"
      ? { phoneNumber: payloadOrPhone, password: passwordArg ?? "", displayName: displayNameArg }
      : payloadOrPhone;

  if (!isSupabaseConfigured) {
    throw new Error("Chưa cấu hình Supabase: thêm EXPO_PUBLIC_SUPABASE_URL và EXPO_PUBLIC_SUPABASE_ANON_KEY vào .env.");
  }

  const appPhone = toAppPhone(payload.phoneNumber);

  if (!appPhone || !payload.password) {
    throw new Error("Phone number and password are required.");
  }

  const { data, error } = await supabase
    .rpc("app_sign_up_phone", {
      p_phone: appPhone,
      p_password: payload.password,
      p_full_name: payload.displayName ?? "",
    })
    .maybeSingle();

  if (error && isPostgrestRpcMissingError(error)) {
    return signUpWithPhoneViaSupabaseAuth(payload, appPhone);
  }
  if (error) {
    throw normalizeCustomAuthError(error);
  }
  if (!data) {
    throw new Error("Không thể tạo tài khoản.");
  }

  return toUserProfileFromRpc(data as Record<string, any>);
}

export async function signInUserAccountWithPhone(payload: { phoneNumber: string; password: string }): Promise<Record<string, unknown> | null>;
export async function signInUserAccountWithPhone(phoneNumber: string, password: string): Promise<Record<string, unknown> | null>;
export async function signInUserAccountWithPhone(
  payloadOrPhone: { phoneNumber: string; password: string } | string,
  passwordArg?: string
) {
  const payload =
    typeof payloadOrPhone === "string"
      ? { phoneNumber: payloadOrPhone, password: passwordArg ?? "" }
      : payloadOrPhone;

  if (!isSupabaseConfigured) {
    throw new Error("Chưa cấu hình Supabase: thêm EXPO_PUBLIC_SUPABASE_URL và EXPO_PUBLIC_SUPABASE_ANON_KEY vào .env.");
  }

  const appPhone = toAppPhone(payload.phoneNumber);

  if (!appPhone || !payload.password) {
    throw new Error("Phone number and password are required.");
  }

  const { data, error } = await supabase
    .rpc("app_sign_in_phone", {
      p_phone: appPhone,
      p_password: payload.password,
    })
    .maybeSingle();

  if (error && isPostgrestRpcMissingError(error)) {
    const viaAuth = await signInWithPhoneViaSupabaseAuth(appPhone, payload.password);
    return viaAuth;
  }
  if (error) {
    throw normalizeCustomAuthError(error);
  }
  if (!data) return null;

  return toUserProfileFromRpc(data as Record<string, any>);
}

export type PartnerApplicationAdminRow = {
  id: string;
  userId: string;
  applicantPhone: string;
  fullName: string;
  citizenId: string;
  birthDay: number;
  birthMonth: number;
  birthYear: number;
  expertiseId: string;
  expertiseTitle: string;
  experienceYears: number;
  experienceMonths: number;
  registrationKind: "model" | "photographer";
  portraitUrl: string;
  idCardUrl: string;
  status: string;
  submittedAt: string;
  rejectionReason: string | null;
};

function mapPartnerApplicationAdminRow(row: Record<string, unknown>): PartnerApplicationAdminRow {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    applicantPhone: String(row.applicant_phone ?? ""),
    fullName: String(row.full_name ?? ""),
    citizenId: String(row.citizen_id ?? ""),
    birthDay: Number(row.birth_day ?? 0),
    birthMonth: Number(row.birth_month ?? 0),
    birthYear: Number(row.birth_year ?? 0),
    expertiseId: String(row.expertise_id ?? ""),
    expertiseTitle: String(row.expertise_title ?? ""),
    experienceYears: Number(row.experience_years ?? 0),
    experienceMonths: Number(row.experience_months ?? 0),
    registrationKind:
      String(row.registration_kind ?? "").toLowerCase() === "photographer" ? "photographer" : "model",
    portraitUrl: String(row.portrait_url ?? ""),
    idCardUrl: String(row.id_card_url ?? ""),
    status: String(row.status ?? ""),
    submittedAt: String(row.submitted_at ?? ""),
    rejectionReason: row.rejection_reason != null ? String(row.rejection_reason) : null,
  };
}

function normalizePartnerApplicationError(error: unknown): Error {
  const raw = formatErrorMessage(error);
  const m = raw.toLowerCase();
  if (m.includes("already_pending")) return new Error("Bạn đã có hồ sơ đang chờ duyệt.");
  if (m.includes("already_worker")) return new Error("Tài khoản đã là Partner / thợ.");
  if (m.includes("not_admin")) return new Error("Chỉ quản trị viên mới thực hiện được.");
  if (m.includes("already_reviewed")) return new Error("Đơn này đã được xử lý.");
  if (m.includes("application_not_found")) return new Error("Không tìm thấy đơn đăng ký.");
  return new Error(raw);
}

export async function submitPartnerApplication(payload: {
  userId: string;
  portraitUrl: string;
  idCardUrl: string;
  fullName: string;
  citizenId: string;
  birthDay: number;
  birthMonth: number;
  birthYear: number;
  expertiseId: string;
  expertiseTitle: string;
  experienceYears: number;
  experienceMonths: number;
  registrationKind: "model" | "photographer";
}): Promise<string> {
  if (!isSupabaseConfigured) {
    throw new Error("Chưa cấu hình Supabase.");
  }

  const { data, error } = await supabase.rpc("app_submit_partner_application", {
    p_user_id: payload.userId,
    p_portrait_url: payload.portraitUrl,
    p_id_card_url: payload.idCardUrl,
    p_full_name: payload.fullName,
    p_citizen_id: payload.citizenId,
    p_birth_day: payload.birthDay,
    p_birth_month: payload.birthMonth,
    p_birth_year: payload.birthYear,
    p_expertise_id: payload.expertiseId,
    p_expertise_title: payload.expertiseTitle,
    p_experience_years: payload.experienceYears,
    p_experience_months: payload.experienceMonths,
    p_registration_kind: payload.registrationKind,
  });

  if (error) throw normalizePartnerApplicationError(error);
  const id = typeof data === "string" ? data : data != null ? String(data) : "";
  if (!id) throw new Error("Không nhận được mã đơn từ máy chủ.");
  return id;
}

export async function listPartnerApplicationsForAdmin(
  adminUserId: string,
  statusFilter: "pending" | "approved" | "rejected" | "" = "pending",
): Promise<PartnerApplicationAdminRow[]> {
  if (!isSupabaseConfigured) return [];

  const { data, error } = await supabase.rpc("app_list_partner_applications_for_admin", {
    p_admin_id: adminUserId,
    p_status: statusFilter,
  });

  if (error) throw normalizePartnerApplicationError(error);
  const rows = (data ?? []) as Record<string, unknown>[];
  return rows.map(mapPartnerApplicationAdminRow);
}

export async function reviewPartnerApplication(params: {
  adminUserId: string;
  applicationId: string;
  approve: boolean;
  rejectionReason?: string | null;
}): Promise<void> {
  if (!isSupabaseConfigured) {
    throw new Error("Chưa cấu hình Supabase.");
  }

  const { error } = await supabase.rpc("app_review_partner_application", {
    p_admin_id: params.adminUserId,
    p_application_id: params.applicationId,
    p_approve: params.approve,
    p_rejection_reason: params.rejectionReason ?? null,
  });

  if (error) throw normalizePartnerApplicationError(error);
}

export async function getLatestPartnerApplicationByUserId(userId: string): Promise<PartnerApplication | null> {
  const row = await getUserProfileByUid(userId);
  if (!row) return null;
  const id = row.partnerApplicationId as string | undefined;
  const status = row.partnerApplicationStatus as string | undefined;
  if (!id || status == null || status === "none") return null;
  if (status !== "pending" && status !== "approved" && status !== "rejected") return null;
  return {
    id,
    status,
    approvedAt: typeof row.partnerRoleApprovedAt === "string" ? row.partnerRoleApprovedAt : undefined,
  };
}

export async function getServices() {
  const { data } = await supabase.from("services").select("*").eq("is_active", true).order("created_at", { ascending: false });
  return (data ?? []).map((item) => ({
    id: item.id,
    name: item.name,
    description: item.description ?? "",
    basePrice: moneyToNumber(item.base_price),
    duration: item.duration_minutes ?? 60,
  }));
}

// ---------------------------
// Reviews / notifications (legacy compatibility)
// ---------------------------
export async function createSharedReviewRecord(payload: Record<string, unknown>) {
  const { data, error } = await supabase
    .from("community_comments")
    .insert({
      post_id: String(payload.postId ?? payload.bookingId ?? ""),
      user_id: String(payload.userId ?? ""),
      content: String(payload.comment ?? ""),
    })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function getSharedReviewRecords() {
  return [];
}

export async function notifyBookingCompleted(_payload?: unknown) {
  return true;
}
export async function notifyBookingConfirmed(_payload?: unknown) {
  return true;
}
type PushPayload = {
  city?: string;
  title?: string;
  body?: string;
  jobId?: string;
  /** Khách đăng việc — thợ trong danh sách chặn của khách sẽ không nhận push. */
  customerId?: string;
  lat?: number;
  lng?: number;
  radiusKm?: number;
};

function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((aLat * Math.PI) / 180) *
      Math.cos((bLat * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * (2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x)));
}

async function pushExpoTokens(tokens: string[], title: string, body: string, data?: Record<string, unknown>) {
  if (tokens.length === 0) return;
  const messages = tokens.map((token) => ({
    to: token,
    sound: "default" as const,
    title,
    body,
    data: data ?? {},
  }));
  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100);
    await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Accept-encoding": "gzip, deflate",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(chunk),
    });
  }
}

export async function notifyNewJobForCity(payload?: PushPayload) {
  if (!payload?.city) return true;
  const radiusKm = payload.radiusKm ?? 15;
  const title = payload.title ?? "Công việc mới gần bạn";
  const body = payload.body ?? "Có khách hàng vừa đăng việc trong khu vực của bạn.";

  const workersRes = await supabase
    .from("worker_profiles")
    .select("user_id,service_areas,current_lat,current_lng,profiles!inner(id,role,is_active,push_token)")
    .eq("profiles.role", "worker")
    .eq("profiles.is_active", true);

  if (workersRes.error) {
    // fallback: at least keep an in-app city notification record
    await supabase.from("app_notifications").insert({
      target_city: payload.city,
      event_type: "new_job",
      title,
      body,
      payload: payload.jobId ? { jobId: payload.jobId } : {},
    });
    return true;
  }

  const workers = workersRes.data ?? [];
  const targetUsers: string[] = [];
  const tokens: string[] = [];

  const blockedWorkers = new Set<string>();
  if (payload.customerId && isUuid(payload.customerId)) {
    const bl = await supabase
      .from("customer_tasker_links")
      .select("worker_id")
      .eq("customer_id", payload.customerId)
      .eq("link_type", "blocked");
    if (!bl.error) {
      (bl.data ?? []).forEach((r: { worker_id: string }) => {
        blockedWorkers.add(r.worker_id);
      });
    }
  }

  workers.forEach((row: any) => {
    if (blockedWorkers.has(row.user_id)) return;
    const serviceAreas = Array.isArray(row.service_areas) ? row.service_areas.map((x: unknown) => String(x).toLowerCase()) : [];
    const inCityByArea = serviceAreas.includes(String(payload.city).toLowerCase());
    const hasGeo =
      typeof row.current_lat === "number" &&
      typeof row.current_lng === "number" &&
      typeof payload.lat === "number" &&
      typeof payload.lng === "number";
    const inRadius =
      hasGeo &&
      haversineKm(payload.lat as number, payload.lng as number, row.current_lat, row.current_lng) <= radiusKm;

    if (!inCityByArea && !inRadius) return;

    targetUsers.push(row.user_id);
    const token = row.profiles?.push_token;
    if (typeof token === "string" && token.trim()) {
      tokens.push(token);
    }
  });

  if (targetUsers.length > 0) {
    const rows = targetUsers.map((userId) => ({
      target_user_id: userId,
      target_city: payload.city,
      event_type: "new_job",
      title,
      body,
      payload: payload.jobId ? { jobId: payload.jobId } : {},
    }));
    await supabase.from("app_notifications").insert(rows);
  } else {
    await supabase.from("app_notifications").insert({
      target_city: payload.city,
      event_type: "new_job",
      title,
      body,
      payload: payload.jobId ? { jobId: payload.jobId } : {},
    });
  }

  await pushExpoTokens(tokens, title, body, payload.jobId ? { jobId: payload.jobId } : {});
  return true;
}
export async function notifyReviewReminder(_payload?: unknown) {
  return true;
}

export async function getNotifications(_userId: string) {
  const { data, error } = await supabase
    .from("app_notifications")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw error;
  return data ?? [];
}

export async function markNotificationAsRead(id: string) {
  const { error } = await supabase
    .from("app_notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
  return true;
}

// ---------------------------
// Marketplace jobs (customer <-> worker bidding flow)
// ---------------------------
export type MarketplaceJobRow = {
  id: string;
  customerId: string;
  serviceTitle: string;
  /** Đặt mẫu hay đặt nghiệp (null = dữ liệu cũ). */
  providerType?: "model" | "photographer";
  /** Hạng mục buổi chụp (vd. Chụp studio). */
  serviceCategory?: string;
  customerName: string;
  customerPhone: string;
  addressLabel: string;
  addressDetail: string;
  city: string;
  schedule: string;
  note: string;
  status: "open" | "assigned" | "completed";
  assignedWorkerId?: string;
  assignedWorkerName?: string;
  selectedBidId?: string;
  lat?: number;
  lng?: number;
  createdAt: string;
  updatedAt: string;
  budgetTotal?: number;
};

export type MarketplaceBidRow = {
  id: string;
  jobId: string;
  workerId: string;
  workerName: string;
  workerCity: string;
  quoteAmount: number;
  introMessage: string;
  approved: boolean;
  createdAt: string;
};

export type MarketplaceMessageRow = {
  id: string;
  jobId: string;
  workerId: string;
  senderRole: "customer" | "worker";
  senderName: string;
  text: string;
  createdAt: string;
};

export type MarketplaceInvoiceRow = {
  id: string;
  jobId: string;
  workerId: string;
  customerName: string;
  workerName: string;
  serviceTitle: string;
  amount: number;
  createdAt: string;
};

export async function createMarketplaceJob(payload: {
  customerId: string;
  serviceTitle: string;
  providerType?: "model" | "photographer";
  serviceCategory?: string;
  customerName: string;
  customerPhone: string;
  addressLabel: string;
  addressDetail: string;
  city: string;
  lat?: number;
  lng?: number;
  schedule: string;
  note: string;
}): Promise<MarketplaceJobRow> {
  const { data, error } = await supabase
    .from("marketplace_job_posts")
    .insert({
      customer_id: payload.customerId,
      service_title: payload.serviceTitle,
      provider_type: payload.providerType ?? null,
      service_category: payload.serviceCategory ?? null,
      customer_name: payload.customerName,
      customer_phone: payload.customerPhone,
      address_label: payload.addressLabel,
      address_detail: payload.addressDetail,
      city: payload.city,
      lat: payload.lat ?? null,
      lng: payload.lng ?? null,
      schedule_text: payload.schedule,
      note: payload.note,
      status: "open",
    })
    .select("*")
    .single();
  if (error || !data) throw error ?? new Error("Không thể tạo công việc.");

  return {
    id: data.id,
    customerId: data.customer_id,
    serviceTitle: data.service_title,
    providerType:
      data.provider_type === "photographer"
        ? "photographer"
        : data.provider_type === "model"
          ? "model"
          : undefined,
    serviceCategory: data.service_category ?? undefined,
    customerName: data.customer_name,
    customerPhone: data.customer_phone,
    addressLabel: data.address_label,
    addressDetail: data.address_detail,
    city: data.city,
    schedule: data.schedule_text,
    note: data.note ?? "",
    status: data.status,
    assignedWorkerId: data.assigned_worker_id ?? undefined,
    assignedWorkerName: data.assigned_worker_name ?? undefined,
    selectedBidId: data.selected_bid_id ?? undefined,
    lat: data.lat ?? undefined,
    lng: data.lng ?? undefined,
    createdAt: data.created_at ?? safeNow(),
    updatedAt: data.updated_at ?? safeNow(),
    budgetTotal: data.budget_total != null ? Number(data.budget_total) : undefined,
  };
}

export async function getMarketplaceSnapshot(params?: { customerId?: string; workerId?: string }) {
  let jobsQuery = supabase.from("marketplace_job_posts").select("*").order("created_at", { ascending: false });
  if (params?.customerId && isUuid(params.customerId)) {
    jobsQuery = jobsQuery.eq("customer_id", params.customerId);
  }
  const jobsRes = await jobsQuery;
  if (jobsRes.error) throw jobsRes.error;

  const jobsData = jobsRes.data ?? [];
  const jobIds = jobsData.map((job) => job.id);
  const bidsRes = jobIds.length
    ? await supabase.from("marketplace_job_bids").select("*").in("job_id", jobIds).order("created_at", { ascending: true })
    : { data: [], error: null as any };
  if (bidsRes.error) throw bidsRes.error;

  const msgRes = jobIds.length
    ? await supabase.from("marketplace_job_messages").select("*").in("job_id", jobIds).order("created_at", { ascending: true })
    : { data: [], error: null as any };
  if (msgRes.error) throw msgRes.error;

  const invRes = jobIds.length
    ? await supabase.from("marketplace_job_invoices").select("*").in("job_id", jobIds).order("created_at", { ascending: false })
    : { data: [], error: null as any };
  if (invRes.error) throw invRes.error;

  const jobs: MarketplaceJobRow[] = jobsData.map((data: any) => ({
    id: data.id,
    customerId: data.customer_id,
    serviceTitle: data.service_title,
    providerType:
      data.provider_type === "photographer"
        ? "photographer"
        : data.provider_type === "model"
          ? "model"
          : undefined,
    serviceCategory: data.service_category ?? undefined,
    customerName: data.customer_name,
    customerPhone: data.customer_phone,
    addressLabel: data.address_label,
    addressDetail: data.address_detail,
    city: data.city,
    schedule: data.schedule_text,
    note: data.note ?? "",
    status: data.status,
    assignedWorkerId: data.assigned_worker_id ?? undefined,
    assignedWorkerName: data.assigned_worker_name ?? undefined,
    selectedBidId: data.selected_bid_id ?? undefined,
    lat: data.lat ?? undefined,
    lng: data.lng ?? undefined,
    createdAt: data.created_at ?? safeNow(),
    updatedAt: data.updated_at ?? safeNow(),
    budgetTotal: data.budget_total != null ? Number(data.budget_total) : undefined,
  }));

  const bids: MarketplaceBidRow[] = (bidsRes.data ?? []).map((data: any) => ({
    id: data.id,
    jobId: data.job_id,
    workerId: data.worker_id,
    workerName: data.worker_name,
    workerCity: data.worker_city,
    quoteAmount: Number(data.quote_amount ?? 0),
    introMessage: data.intro_message ?? "",
    approved: Boolean(data.approved),
    createdAt: data.created_at ?? safeNow(),
  }));

  const messages: MarketplaceMessageRow[] = (msgRes.data ?? []).map((data: any) => ({
    id: data.id,
    jobId: data.job_id,
    workerId: data.worker_id,
    senderRole: data.sender_role,
    senderName: data.sender_name,
    text: data.message_text ?? "",
    createdAt: data.created_at ?? safeNow(),
  }));

  const invoices: MarketplaceInvoiceRow[] = (invRes.data ?? []).map((data: any) => ({
    id: data.id,
    jobId: data.job_id,
    workerId: data.worker_id,
    customerName: data.customer_name,
    workerName: data.worker_name,
    serviceTitle: data.service_title,
    amount: Number(data.amount ?? 0),
    createdAt: data.created_at ?? safeNow(),
  }));

  return { jobs, bids, messages, invoices };
}

export async function upsertMarketplaceBid(payload: {
  jobId: string;
  workerId: string;
  workerName: string;
  workerCity: string;
  quoteAmount: number;
  introMessage: string;
}): Promise<MarketplaceBidRow> {
  const { data, error } = await supabase
    .from("marketplace_job_bids")
    .upsert(
      {
        job_id: payload.jobId,
        worker_id: payload.workerId,
        worker_name: payload.workerName,
        worker_city: payload.workerCity,
        quote_amount: payload.quoteAmount,
        intro_message: payload.introMessage,
      },
      { onConflict: "job_id,worker_id" },
    )
    .select("*")
    .single();
  if (error || !data) throw error ?? new Error("Không thể gửi báo giá.");
  return {
    id: data.id,
    jobId: data.job_id,
    workerId: data.worker_id,
    workerName: data.worker_name,
    workerCity: data.worker_city,
    quoteAmount: Number(data.quote_amount ?? 0),
    introMessage: data.intro_message ?? "",
    approved: Boolean(data.approved),
    createdAt: data.created_at ?? safeNow(),
  };
}

export async function createMarketplaceMessage(payload: {
  jobId: string;
  workerId: string;
  senderRole: "customer" | "worker";
  senderName: string;
  text: string;
}): Promise<MarketplaceMessageRow> {
  const { data, error } = await supabase
    .from("marketplace_job_messages")
    .insert({
      job_id: payload.jobId,
      worker_id: payload.workerId,
      sender_role: payload.senderRole,
      sender_name: payload.senderName,
      message_text: payload.text,
    })
    .select("*")
    .single();
  if (error || !data) throw error ?? new Error("Không thể gửi tin nhắn.");
  return {
    id: data.id,
    jobId: data.job_id,
    workerId: data.worker_id,
    senderRole: data.sender_role,
    senderName: data.sender_name,
    text: data.message_text ?? "",
    createdAt: data.created_at ?? safeNow(),
  };
}

export async function approveMarketplaceBid(params: { jobId: string; bidId: string }): Promise<MarketplaceInvoiceRow> {
  const bidRes = await supabase.from("marketplace_job_bids").select("*").eq("id", params.bidId).eq("job_id", params.jobId).single();
  if (bidRes.error || !bidRes.data) throw bidRes.error ?? new Error("Không tìm thấy báo giá.");
  const bid = bidRes.data;

  const jobRes = await supabase.from("marketplace_job_posts").select("*").eq("id", params.jobId).single();
  if (jobRes.error || !jobRes.data) throw jobRes.error ?? new Error("Không tìm thấy công việc.");
  const job = jobRes.data;

  const updateJob = await supabase
    .from("marketplace_job_posts")
    .update({
      status: "assigned",
      assigned_worker_id: bid.worker_id,
      assigned_worker_name: bid.worker_name,
      selected_bid_id: bid.id,
    })
    .eq("id", params.jobId);
  if (updateJob.error) throw updateJob.error;

  const updateBids = await supabase
    .from("marketplace_job_bids")
    .update({ approved: false })
    .eq("job_id", params.jobId);
  if (updateBids.error) throw updateBids.error;

  const updateSelected = await supabase
    .from("marketplace_job_bids")
    .update({ approved: true })
    .eq("id", params.bidId);
  if (updateSelected.error) throw updateSelected.error;

  const invoiceRes = await supabase
    .from("marketplace_job_invoices")
    .insert({
      job_id: params.jobId,
      worker_id: bid.worker_id,
      customer_name: job.customer_name,
      worker_name: bid.worker_name,
      service_title: job.service_title,
      amount: bid.quote_amount,
    })
    .select("*")
    .single();
  if (invoiceRes.error || !invoiceRes.data) throw invoiceRes.error ?? new Error("Không thể tạo hóa đơn.");

  const invoice = invoiceRes.data;
  return {
    id: invoice.id,
    jobId: invoice.job_id,
    workerId: invoice.worker_id,
    customerName: invoice.customer_name,
    workerName: invoice.worker_name,
    serviceTitle: invoice.service_title,
    amount: Number(invoice.amount ?? 0),
    createdAt: invoice.created_at ?? safeNow(),
  };
}

let marketplaceRealtimeSubscriptionSeq = 0;

/** Đăng ký Postgres realtime cho marketplace — mỗi lần gọi dùng topic riêng (client Supabase tái dùng topic cũ nếu còn trong pool). */
export function subscribeMarketplaceChanges(onChange: () => void) {
  marketplaceRealtimeSubscriptionSeq += 1;
  const topic = `marketplace-realtime-${marketplaceRealtimeSubscriptionSeq}`;
  const channel = supabase
    .channel(topic)
    .on("postgres_changes", { event: "*", schema: "public", table: "marketplace_job_posts" }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "marketplace_job_bids" }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "marketplace_job_messages" }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "marketplace_job_invoices" }, onChange)
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}

export async function completeMarketplaceJobAsCustomer(params: { jobId: string; customerId: string }) {
  if (!isUuid(params.jobId) || !isUuid(params.customerId)) {
    throw new Error("Thông tin không hợp lệ.");
  }
  const { data, error } = await supabase
    .from("marketplace_job_posts")
    .update({ status: "completed" })
    .eq("id", params.jobId)
    .eq("customer_id", params.customerId)
    .eq("status", "assigned")
    .select("id")
    .maybeSingle();
  if (error) throw error;
  if (!data) {
    throw new Error("Chỉ có thể hoàn thành đơn đã chốt thợ và thuộc tài khoản của bạn.");
  }
}

export type AppPromotionRow = {
  id: string;
  title: string;
  description: string;
  promoKind: "deal" | "coupon";
  discountLabel?: string;
  code?: string;
  validUntil?: string;
  sortOrder: number;
};

export async function listActivePromotions(): Promise<AppPromotionRow[]> {
  const { data, error } = await supabase
    .from("app_promotions")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []).map((row: any) => ({
    id: row.id,
    title: row.title ?? "",
    description: row.description ?? "",
    promoKind: row.promo_kind === "coupon" ? "coupon" : "deal",
    discountLabel: row.discount_label ?? undefined,
    code: row.code ?? undefined,
    validUntil: row.valid_until ?? undefined,
    sortOrder: Number(row.sort_order ?? 0),
  }));
}

export type CustomerTaskerSummary = {
  workerId: string;
  displayName: string;
  phone?: string;
  avatarUrl?: string;
  linkedAt: string;
};

export async function listCustomerFavoriteWorkers(customerId: string): Promise<CustomerTaskerSummary[]> {
  if (!isUuid(customerId)) return [];
  const links = await supabase
    .from("customer_tasker_links")
    .select("worker_id, created_at")
    .eq("customer_id", customerId)
    .eq("link_type", "favorite")
    .order("created_at", { ascending: false });
  if (links.error) throw links.error;
  const ids = (links.data ?? []).map((r: any) => r.worker_id as string);
  if (ids.length === 0) return [];

  const profs = await supabase.from("profiles").select("id, full_name, phone, avatar_url").in("id", ids);
  if (profs.error) throw profs.error;
  const byId = new Map((profs.data ?? []).map((p: any) => [p.id as string, p]));

  return (links.data ?? []).map((row: any) => {
    const p = byId.get(row.worker_id);
    return {
      workerId: row.worker_id,
      displayName: (p?.full_name as string)?.trim() || "Partner",
      phone: (p?.phone as string) || undefined,
      avatarUrl: (p?.avatar_url as string) || undefined,
      linkedAt: row.created_at ?? safeNow(),
    };
  });
}

export async function listCustomerBlockedWorkers(customerId: string): Promise<CustomerTaskerSummary[]> {
  if (!isUuid(customerId)) return [];
  const links = await supabase
    .from("customer_tasker_links")
    .select("worker_id, created_at")
    .eq("customer_id", customerId)
    .eq("link_type", "blocked")
    .order("created_at", { ascending: false });
  if (links.error) throw links.error;
  const ids = (links.data ?? []).map((r: any) => r.worker_id as string);
  if (ids.length === 0) return [];

  const profs = await supabase.from("profiles").select("id, full_name, phone, avatar_url").in("id", ids);
  if (profs.error) throw profs.error;
  const byId = new Map((profs.data ?? []).map((p: any) => [p.id as string, p]));

  return (links.data ?? []).map((row: any) => {
    const p = byId.get(row.worker_id);
    return {
      workerId: row.worker_id,
      displayName: (p?.full_name as string)?.trim() || "Partner",
      phone: (p?.phone as string) || undefined,
      avatarUrl: (p?.avatar_url as string) || undefined,
      linkedAt: row.created_at ?? safeNow(),
    };
  });
}

export async function addCustomerFavoriteWorker(customerId: string, workerId: string) {
  if (!isUuid(customerId) || !isUuid(workerId)) throw new Error("Thông tin không hợp lệ.");
  await supabase
    .from("customer_tasker_links")
    .delete()
    .eq("customer_id", customerId)
    .eq("worker_id", workerId)
    .eq("link_type", "blocked");
  const { error } = await supabase.from("customer_tasker_links").upsert(
    { customer_id: customerId, worker_id: workerId, link_type: "favorite" },
    { onConflict: "customer_id,worker_id,link_type" },
  );
  if (error) throw error;
}

export async function removeCustomerFavoriteWorker(customerId: string, workerId: string) {
  if (!isUuid(customerId) || !isUuid(workerId)) return;
  await supabase
    .from("customer_tasker_links")
    .delete()
    .eq("customer_id", customerId)
    .eq("worker_id", workerId)
    .eq("link_type", "favorite");
}

export async function addCustomerBlockedWorker(customerId: string, workerId: string) {
  if (!isUuid(customerId) || !isUuid(workerId)) throw new Error("Thông tin không hợp lệ.");
  await supabase
    .from("customer_tasker_links")
    .delete()
    .eq("customer_id", customerId)
    .eq("worker_id", workerId)
    .eq("link_type", "favorite");
  const { error } = await supabase.from("customer_tasker_links").upsert(
    { customer_id: customerId, worker_id: workerId, link_type: "blocked" },
    { onConflict: "customer_id,worker_id,link_type" },
  );
  if (error) throw error;
}

export async function removeCustomerBlockedWorker(customerId: string, workerId: string) {
  if (!isUuid(customerId) || !isUuid(workerId)) return;
  await supabase
    .from("customer_tasker_links")
    .delete()
    .eq("customer_id", customerId)
    .eq("worker_id", workerId)
    .eq("link_type", "blocked");
}

/** Các khách đã chặn thợ `workerId` — dùng để ẩn việc trong app thợ. */
export async function listCustomerIdsBlockingWorker(workerId: string): Promise<string[]> {
  if (!isUuid(workerId)) return [];
  const { data, error } = await supabase
    .from("customer_tasker_links")
    .select("customer_id")
    .eq("worker_id", workerId)
    .eq("link_type", "blocked");
  if (error) throw error;
  return [...new Set((data ?? []).map((r: any) => r.customer_id as string))];
}

export async function updateWorkerLiveLocation(payload: {
  workerId: string;
  city?: string;
  lat?: number;
  lng?: number;
}) {
  if (!payload.workerId) return false;
  const patch: Record<string, unknown> = {
    location_updated_at: new Date().toISOString(),
  };
  if (typeof payload.lat === "number") patch.current_lat = payload.lat;
  if (typeof payload.lng === "number") patch.current_lng = payload.lng;
  if (payload.city) patch.service_areas = [payload.city];

  const { error } = await supabase.from("worker_profiles").upsert(
    {
      user_id: payload.workerId,
      ...patch,
    },
    { onConflict: "user_id" },
  );
  if (error) throw error;
  return true;
}

// ---------------------------
// Wallet
// ---------------------------
export async function getOrCreateWallet(ownerId: string) {
  const existing = await supabase.from("wallets").select("*").eq("owner_id", ownerId).maybeSingle();
  if (existing.data) return existing.data;

  const inserted = await supabase.from("wallets").insert({ owner_id: ownerId }).select("*").single();
  return inserted.data;
}

export async function getWalletTransactions(ownerId: string): Promise<WalletTransaction[]> {
  const { data } = await supabase
    .from("wallet_transactions")
    .select("*")
    .eq("owner_id", ownerId)
    .order("created_at", { ascending: false });

  return (data ?? []).map((item) => ({
    id: item.id,
    ownerId: item.owner_id,
    amount: moneyToNumber(item.amount),
    feeAmount: moneyToNumber(item.fee_amount),
    netAmount: moneyToNumber(item.net_amount),
    txType: item.tx_type,
    status: item.status,
    note: item.note ?? "",
    createdAt: item.created_at ?? safeNow(),
  }));
}

export type CustomerWalletSummary = {
  availableBalance: number;
  pendingBalance: number;
  currency: string;
};

/** Ví khách — RPC `app_customer_wallet_summary` (custom phone auth / anon). */
export async function getCustomerWalletSummary(userId: string): Promise<CustomerWalletSummary> {
  const { data, error } = await supabase.rpc("app_customer_wallet_summary", { p_user_id: userId }).maybeSingle();
  if (!error && data && typeof data === "object") {
    const row = data as Record<string, unknown>;
    return {
      availableBalance: moneyToNumber(row.available_balance),
      pendingBalance: moneyToNumber(row.pending_balance),
      currency: typeof row.currency === "string" ? row.currency : "VND",
    };
  }
  return { availableBalance: 0, pendingBalance: 0, currency: "VND" };
}

/** Lịch sử — RPC trước; fallback `getWalletTransactions` khi đã có JWT Supabase. */
export async function listCustomerWalletTransactions(
  userId: string,
  limit: number = 100,
): Promise<WalletTransaction[]> {
  const capped = Math.min(200, Math.max(1, limit));
  const { data, error } = await supabase.rpc("app_customer_wallet_transactions", {
    p_user_id: userId,
    p_limit: capped,
  });

  if (!error && Array.isArray(data)) {
    return (data as Record<string, unknown>[]).map((item) => {
      const fee = moneyToNumber(item.fee_amount);
      const amt = moneyToNumber(item.amount);
      return {
        id: String(item.id),
        ownerId: userId,
        amount: amt,
        feeAmount: fee,
        netAmount: amt - fee,
        txType: String(item.tx_type ?? ""),
        status: String(item.status ?? ""),
        note: String(item.note ?? ""),
        createdAt: String(item.created_at ?? safeNow()),
      };
    });
  }

  try {
    return await getWalletTransactions(userId);
  } catch {
    return [];
  }
}

/** Đăng ký phiên PayOS sau khi tạo orderCode (để Edge xác nhận và cộng ví). */
export async function registerPayOsTopupSession(userId: string, orderCode: number, amount: number): Promise<void> {
  const { error } = await supabase.rpc("app_payos_register_session", {
    p_user_id: userId,
    p_order_code: orderCode,
    p_amount: amount,
  });
  if (error) throw error;
}

export type FinalizePayOsTopupResult = {
  ok: boolean;
  credited?: boolean;
  raw?: Record<string, unknown>;
  invokeError?: string;
};

/** Gọi Edge `payos-confirm` — cần deploy function + PAYOS_* secrets trên Supabase. */
export async function finalizePayOsTopupWithEdge(orderCode: number): Promise<FinalizePayOsTopupResult> {
  try {
    const { data, error } = await supabase.functions.invoke("payos-confirm", {
      body: { orderCode },
    });

    if (error) {
      return { ok: false, invokeError: error.message ?? "invoke_failed" };
    }

    const raw = typeof data === "object" && data !== null ? (data as Record<string, unknown>) : undefined;
    if (!raw) {
      return { ok: false };
    }

    const ok = Boolean(raw.ok);
    const credited = Boolean(raw.credited);
    return { ok, credited, raw };
  } catch (e) {
    return { ok: false, invokeError: e instanceof Error ? e.message : String(e) };
  }
}

export async function walletTopUp(ownerId: string, amount: number, note?: string) {
  const wallet = await getOrCreateWallet(ownerId);
  const { data, error } = await supabase
    .from("wallet_transactions")
    .insert({
      wallet_id: wallet.id,
      owner_id: ownerId,
      tx_type: "topup",
      status: "succeeded",
      amount,
      note: note ?? "Top up",
    })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function createWithdrawalRequest(
  ownerId: string,
  amount: number,
  bank: { bankName: string; bankAccountNo: string; bankAccountName: string }
) {
  const wallet = await getOrCreateWallet(ownerId);
  const tx = await supabase
    .from("wallet_transactions")
    .insert({
      wallet_id: wallet.id,
      owner_id: ownerId,
      tx_type: "withdrawal",
      status: "pending",
      amount,
      note: "Withdrawal request",
    })
    .select("*")
    .single();

  if (tx.error || !tx.data) throw tx.error ?? new Error("Cannot create withdrawal transaction");

  const { data, error } = await supabase
    .from("withdrawal_requests")
    .insert({
      wallet_transaction_id: tx.data.id,
      owner_id: ownerId,
      bank_name: bank.bankName,
      bank_account_no: bank.bankAccountNo,
      bank_account_name: bank.bankAccountName,
    })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

// ---------------------------
// Promotions
// ---------------------------
export async function getActivePromotions() {
  return [];
}

// ---------------------------
// Chat
// ---------------------------
export async function getChatRoomsForUser(userId: string): Promise<ChatRoom[]> {
  const { data } = await supabase
    .from("chat_conversations")
    .select("*")
    .or(`customer_id.eq.${userId},worker_id.eq.${userId}`)
    .order("last_message_at", { ascending: false, nullsFirst: false });

  return (data ?? []).map((item) => ({
    id: item.id,
    bookingId: item.booking_id ?? undefined,
    customerId: item.customer_id,
    workerId: item.worker_id,
    lastMessageAt: item.last_message_at ?? undefined,
    unreadCount: 0,
    isActive: true,
  }));
}

export async function getChatRoomByBooking(bookingId: string): Promise<ChatRoom | null> {
  const { data } = await supabase.from("chat_conversations").select("*").eq("booking_id", bookingId).maybeSingle();
  if (!data) return null;
  return {
    id: data.id,
    bookingId: data.booking_id ?? undefined,
    customerId: data.customer_id,
    workerId: data.worker_id,
    lastMessageAt: data.last_message_at ?? undefined,
    isActive: true,
  };
}

export async function getOrCreateChatRoom(params: { bookingId?: string; customerId: string; workerId: string }) {
  if (params.bookingId) {
    const existing = await getChatRoomByBooking(params.bookingId);
    if (existing) return existing;
  }

  const { data, error } = await supabase
    .from("chat_conversations")
    .insert({
      booking_id: params.bookingId ?? null,
      customer_id: params.customerId,
      worker_id: params.workerId,
    })
    .select("*")
    .single();

  if (error) throw error;
  return {
    id: data.id,
    bookingId: data.booking_id ?? undefined,
    customerId: data.customer_id,
    workerId: data.worker_id,
    lastMessageAt: data.last_message_at ?? undefined,
    isActive: true,
  } as ChatRoom;
}

export async function getChatMessages(roomId: string): Promise<ChatMessage[]> {
  const { data } = await supabase
    .from("chat_messages")
    .select("*")
    .eq("conversation_id", roomId)
    .order("created_at", { ascending: true });

  return (data ?? []).map((item) => ({
    id: item.id,
    roomId: item.conversation_id,
    senderId: item.sender_id,
    message: item.content ?? "",
    createdAt: item.created_at ?? safeNow(),
    type: item.message_type ?? "text",
    isRead: true,
  }));
}

export async function sendChatMessage(roomId: string, senderId: string, message: string) {
  const { data, error } = await supabase
    .from("chat_messages")
    .insert({
      conversation_id: roomId,
      sender_id: senderId,
      message_type: "text",
      content: message,
    })
    .select("*")
    .single();
  if (error) throw error;
  return {
    id: data.id,
    roomId: data.conversation_id,
    senderId: data.sender_id,
    message: data.content ?? "",
    createdAt: data.created_at ?? safeNow(),
    type: data.message_type ?? "text",
  } as ChatMessage;
}

export function subscribeToChatMessages(roomId: string, onNewMessage: (message: ChatMessage) => void) {
  const channel = supabase
    .channel(`chat-${roomId}`)
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "chat_messages", filter: `conversation_id=eq.${roomId}` },
      (payload: any) => {
        const row = payload.new;
        onNewMessage({
          id: row.id,
          roomId: row.conversation_id,
          senderId: row.sender_id,
          message: row.content ?? "",
          createdAt: row.created_at ?? safeNow(),
          type: row.message_type ?? "text",
          isRead: true,
        });
      }
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}

export async function markChatMessagesRead(_roomId: string, _userId: string) {
  return true;
}

// ---------------------------
// Admin chat
// ---------------------------
export async function adminGetChatRooms(): Promise<AdminChatRoom[]> {
  const rooms = await getChatRoomsForUser("");
  return rooms.map((item) => ({ ...item, messageCount: 0 }));
}

export async function adminToggleChatRoom(_roomId: string, _active: boolean) {
  return true;
}
