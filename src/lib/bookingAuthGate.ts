/** Trùng logic `canSyncRemote` trong MarketplaceContext — chỉ user Supabase UUID mới đăng tin thật. */
export function canOpenBookingFlow(user: { authUid?: string } | null | undefined): boolean {
  const uid = user?.authUid?.trim();
  if (!uid) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(uid);
}
