/**
 * Ví đối tác tối thiểu (VNĐ) trước khi trừ phí 20% từ đơn casting thứ 2 trở đi — đồng bộ RPC `app_marketplace_worker_confirm_selection_fee` / `app_marketplace_try_auto_assign_partner_fee` (migration 033).
 * Đơn đầu: không bắt sàn ví (có thể âm sau trừ phí 20%).
 */
export const PARTNER_SELECTION_MIN_WALLET_VND = 300_000;
