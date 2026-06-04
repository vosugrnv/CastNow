import type { UserData } from "../contexts/UserContext";

/** Đối tác CastNow (nhiếp ảnh gia / mẫu ảnh) — không áp dụng cho người chỉ đăng tuyển. */
export function isCastNowPartner(user: UserData | null | undefined): boolean {
  if (!user) return false;
  if (user.role === "worker" || user.role === "admin") return true;
  return user.partnerApplicationStatus === "approved";
}
