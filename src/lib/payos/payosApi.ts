/**
 * PayOS Merchant API (production: https://api-merchant.payos.vn/v2/)
 *
 * ⚠️ Bảo mật: Client ID / API Key / checksum trên Expo vẫn lộ được khi bung bundle.
 * Bản production nên tạo link thanh toán trên server (Edge/API) và giữ checksum bí mật.
 *
 * Callback: mặc định dùng deep link (expo-linking). Tùy chọn HTTPS — xem docs/payos-eas-android.md
 * và EXPO_PUBLIC_PAYOS_RETURN_URL / EXPO_PUBLIC_PAYOS_CANCEL_URL trong .env.example.
 */
import CryptoJS from "crypto-js";

const PAYOS_CREATE_URL = "https://api-merchant.payos.vn/v2/payment-requests";

export function payosConfigured(): boolean {
  return Boolean(
    process.env.EXPO_PUBLIC_PAYOS_CLIENT_ID?.trim() &&
      process.env.EXPO_PUBLIC_PAYOS_API_KEY?.trim() &&
      process.env.EXPO_PUBLIC_PAYOS_CHECKSUM_KEY?.trim(),
  );
}

function payOsHeaders(): Record<string, string> {
  return {
    "Content-Type": "application/json",
    "x-client-id": process.env.EXPO_PUBLIC_PAYOS_CLIENT_ID?.trim() ?? "",
    "x-api-key": process.env.EXPO_PUBLIC_PAYOS_API_KEY?.trim() ?? "",
  };
}

/** Giống @payos/node createSignatureOfPaymentRequest */
export function payosCreateCheckoutSignature(parts: {
  amount: number;
  cancelUrl: string;
  description: string;
  orderCode: number;
  returnUrl: string;
}): string {
  const key = process.env.EXPO_PUBLIC_PAYOS_CHECKSUM_KEY?.trim() ?? "";
  const dataStr = `amount=${parts.amount}&cancelUrl=${parts.cancelUrl}&description=${parts.description}&orderCode=${parts.orderCode}&returnUrl=${parts.returnUrl}`;
  return CryptoJS.HmacSHA256(dataStr, key).toString(CryptoJS.enc.Hex);
}

/** orderCode kiểu số PayOS (< 2^31), tránh timestamp ms tràn INT32 */
export function makePayOsOrderCode(): number {
  const ts = Math.floor(Date.now() / 1000) % 900_000_000;
  const rnd = Math.floor(100_000 + Math.random() * 900_000);
  const n = ts * 1_000 + rnd;
  return (n >>> 0) & 0x7fffffff;
}

export type PayOsCreatePaymentResult = {
  checkoutUrl: string;
  paymentLinkId: string;
  orderCode: number;
};

export async function payosCreateCheckoutLink(payload: {
  orderCode: number;
  amount: number;
  description: string;
  returnUrl: string;
  cancelUrl: string;
}): Promise<PayOsCreatePaymentResult> {
  const signature = payosCreateCheckoutSignature({
    amount: payload.amount,
    cancelUrl: payload.cancelUrl,
    description: payload.description,
    orderCode: payload.orderCode,
    returnUrl: payload.returnUrl,
  });

  const res = await fetch(PAYOS_CREATE_URL, {
    method: "POST",
    headers: payOsHeaders(),
    body: JSON.stringify({
      orderCode: payload.orderCode,
      amount: payload.amount,
      description: payload.description,
      cancelUrl: payload.cancelUrl,
      returnUrl: payload.returnUrl,
      signature,
    }),
  });

  const json = (await res.json()) as Record<string, unknown>;

  if (!res.ok || json.code !== "00") {
    const msg = typeof json.desc === "string" ? json.desc : res.statusText;
    throw new Error(msg || `PayOS ${res.status}`);
  }

  const data = json.data as Record<string, unknown> | undefined;
  const checkoutUrl = String(data?.checkoutUrl ?? "").trim();
  const paymentLinkId = String(data?.paymentLinkId ?? "").trim();

  if (!checkoutUrl || !paymentLinkId) {
    throw new Error("PayOS không trả checkoutUrl.");
  }

  const orderNum = typeof data?.orderCode === "number" ? data.orderCode : Number(data?.orderCode);
  const orderCode = Number.isFinite(orderNum) ? orderNum | 0 : payload.orderCode;

  return { checkoutUrl, paymentLinkId, orderCode };
}

/** Trạng thanh toán để poll sau khi user quay về browser */
export function payOsIsPaidFromPoll(data: Record<string, unknown>): boolean {
  if (!data || data.status === "CANCELLED") return false;
  const amount = Number(data.amount);
  const paid = Number(data.amountPaid ?? 0);
  if (!Number.isFinite(amount) || amount <= 0) return false;
  if (!Number.isFinite(paid)) return false;
  return paid >= amount;
}

export async function payosFetchPaymentInfo(orderCode: number): Promise<{ ok: boolean; data?: Record<string, unknown>; desc?: string }> {
  const url = `https://api-merchant.payos.vn/v2/payment-requests/${encodeURIComponent(String(orderCode))}`;
  const res = await fetch(url, { headers: payOsHeaders() });
  const json = (await res.json()) as Record<string, unknown>;
  if (!res.ok || json.code !== "00") {
    return { ok: false, desc: typeof json.desc === "string" ? json.desc : res.statusText };
  }
  return { ok: true, data: json.data as Record<string, unknown> };
}
