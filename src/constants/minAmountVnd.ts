/** Số tiền tối thiểu (VNĐ) — nạp ví, ngân sách casting, thanh toán PayOS. */
export const MIN_AMOUNT_VND = 50_000;

export function formatMinAmountVnd(locale = "vi-VN"): string {
  return `${new Intl.NumberFormat(locale).format(MIN_AMOUNT_VND)} đ`;
}

export function isValidMinAmountVnd(amount: number): boolean {
  return Number.isFinite(amount) && amount >= MIN_AMOUNT_VND;
}
