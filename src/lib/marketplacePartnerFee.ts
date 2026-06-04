/**
 * Đồng bộ với `app_marketplace_worker_confirm_selection_fee` + `app_marketplace_try_auto_assign_partner_fee` (migration 033) và `app_marketplace_upsert_bid_with_fee`.
 * Đếm đơn đã chốt: `marketplace_job_invoices` theo worker_id.
 */

/** Đơn casting thứ 2 trở đi: ví phải có available_balance ≥ ngưỡng này trước khi trừ phí 20% (tự động khi khách chọn hoặc khi bấm xác nhận). */
export const MARKETPLACE_PARTNER_ACCEPT_GATE_VND = 300_000;

/** @deprecated Dùng MARKETPLACE_PARTNER_ACCEPT_GATE_VND. */
export const MARKETPLACE_PARTNER_MIN_WALLET_VND = MARKETPLACE_PARTNER_ACCEPT_GATE_VND;

/** Phí nền tảng 20% trên số tiền chào giá — đồng bộ RPC (floor). */
export function marketplaceBidAppFeeVnd(quoteAmount: number): number {
  return Math.floor(Math.max(0, quoteAmount) * 0.2);
}

/**
 * Số dư tối thiểu trước khi hệ thống **trừ phí 20%** (tự động khi khách chọn hoặc khi xác nhận thủ công): đơn đầu 0, từ đơn 2 là ≥300k.
 * Gửi chào giá không trừ ví (migration 032).
 */
export function marketplaceMinWalletToConfirmSelectionVnd(partnerPaidCastingCount: number): number {
  return partnerPaidCastingCount > 0 ? MARKETPLACE_PARTNER_ACCEPT_GATE_VND : 0;
}

/** @deprecated Không còn trừ ví lúc chào giá — luôn trả về 0. */
export function marketplaceBidWalletReserveVnd(_partnerPaidCastingCount: number): number {
  return 0;
}

/** @deprecated Gửi chào giá không trừ ví — luôn 0. */
export function marketplaceMinWalletToSubmitBidVnd(_quoteAmount: number, _partnerPaidCastingCount: number): number {
  return 0;
}

/** Giữ tên cũ: cùng nghĩa với `marketplaceMinWalletToConfirmSelectionVnd`. */
export function marketplaceMinWalletBeforeConfirmLegacyVnd(partnerPaidCastingCount: number): number {
  return marketplaceMinWalletToConfirmSelectionVnd(partnerPaidCastingCount);
}

/**
 * @deprecated Dùng `marketplaceBidAppFeeVnd` — phí tính theo chào giá; legacy có thể đã dùng min(quote, budget).
 */
export function marketplacePartnerFeeVnd(budgetTotal: number | undefined, quoteAmount: number): number {
  const cap =
    budgetTotal != null && budgetTotal > 0 ? Math.min(quoteAmount, budgetTotal) : quoteAmount;
  return Math.floor(Math.max(0, cap) * 0.2);
}
