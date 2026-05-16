import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";

import {
  makePayOsOrderCode,
  payosConfigured,
  payosCreateCheckoutLink,
  payosFetchPaymentInfo,
  payOsIsPaidFromPoll,
} from "./payosApi";
import { finalizePayOsTopupWithEdge, registerPayOsTopupSession } from "../supabaseService";

function sleep(ms: number) {
  return new Promise<void>((r) => setTimeout(r, ms));
}

export type PayOsWalletTopUpOutcome = {
  /** User completed payment theo API PayOS poll */
  detectedPaid: boolean;
  /** Edge function xác nhận và cộng tiền */
  credited: boolean;
  orderCode: number;
  /** Lỗi gọi Edge (chưa deploy / thiếu secret) */
  edgeMessage?: string;
};

/**
 * Mở cổng thanh toán PayOS, poll trạng thái, sau đó gọi Edge `payos-confirm` để cộng ví.
 */
export async function runPayOsWalletTopUp(userId: string, amountVnd: number): Promise<PayOsWalletTopUpOutcome> {
  if (!payosConfigured()) {
    throw new Error("Chưa cấu hình PayOS: thiếu EXPO_PUBLIC_PAYOS_CLIENT_ID / API_KEY / CHECKSUM_KEY.");
  }

  if (!Number.isFinite(amountVnd) || amountVnd < 10000) {
    throw new Error("Số tiền tối thiểu 10.000 đ.");
  }

  const orderCode = makePayOsOrderCode();

  const cancelUrl = Linking.createURL("/payos/cancel");
  const returnUrl = Linking.createURL("/payos/return");

  /** Một số cổng chỉ thích mô tả ngắn — giữ ASCII tối đa 9 ký tự */
  const description = "CastNow";

  await registerPayOsTopupSession(userId, orderCode, amountVnd);

  const { checkoutUrl } = await payosCreateCheckoutLink({
    orderCode,
    amount: Math.round(amountVnd),
    description,
    returnUrl,
    cancelUrl,
  });

  await WebBrowser.openAuthSessionAsync(checkoutUrl, returnUrl).catch(async () => {
    await WebBrowser.openBrowserAsync(checkoutUrl);
  });

  WebBrowser.maybeCompleteAuthSession();

  const deadline = Date.now() + 110_000;
  let detectedPaid = false;

  while (Date.now() < deadline) {
    const r = await payosFetchPaymentInfo(orderCode);
    if (r.ok && r.data && payOsIsPaidFromPoll(r.data)) {
      detectedPaid = true;
      break;
    }
    await sleep(2800);
  }

  const fin = await finalizePayOsTopupWithEdge(orderCode);
  const credited = Boolean(fin.credited && fin.ok);

  let edgeMessage = fin.invokeError;
  const errRaw = fin.raw?.error;
  if (!edgeMessage && typeof errRaw === "string") {
    edgeMessage = errRaw;
  }

  return {
    detectedPaid,
    credited,
    orderCode,
    edgeMessage,
  };
}
