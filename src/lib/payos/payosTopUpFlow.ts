import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";

import { formatMinAmountVnd, isValidMinAmountVnd } from "../../constants/minAmountVnd";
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

/**
 * returnUrl / cancelUrl dùng khi tạo chữ ký PayOS.
 * - Nếu set đủ EXPO_PUBLIC_PAYOS_RETURN_URL + EXPO_PUBLIC_PAYOS_CANCEL_URL (HTTPS khuyến nghị),
 *   PayOS / cổng ngân hàng thường ổn định hơn so với scheme app (castnow://) trên Android.
 * - Nếu không set: dùng deep link qua expo-linking (dev: exp://…, bản cài: castnow://…).
 */
function getPayOsRedirectUrls(): { returnUrl: string; cancelUrl: string } {
  const returnUrl = process.env.EXPO_PUBLIC_PAYOS_RETURN_URL?.trim() ?? "";
  const cancelUrl = process.env.EXPO_PUBLIC_PAYOS_CANCEL_URL?.trim() ?? "";
  if (returnUrl.length > 0 && cancelUrl.length > 0) {
    return { returnUrl, cancelUrl };
  }
  return {
    returnUrl: Linking.createURL("/payos/return"),
    cancelUrl: Linking.createURL("/payos/cancel"),
  };
}

/** Android: Custom Tabs / trình duyệt ngoài thường tương thích PayOS hơn ASWebAuthenticationSession-style. */
function shouldOpenPayOsCheckoutInStandaloneBrowser(): boolean {
  if (process.env.EXPO_PUBLIC_PAYOS_FORCE_EXTERNAL_BROWSER === "1") return true;
  if (Platform.OS === "android" && process.env.EXPO_PUBLIC_PAYOS_USE_AUTH_SESSION === "1") {
    return false;
  }
  return Platform.OS === "android";
}

async function openPayOsCheckoutPage(checkoutUrl: string, returnUrl: string): Promise<void> {
  if (shouldOpenPayOsCheckoutInStandaloneBrowser()) {
    await WebBrowser.openBrowserAsync(checkoutUrl);
    return;
  }
  await WebBrowser.openAuthSessionAsync(checkoutUrl, returnUrl).catch(async () => {
    await WebBrowser.openBrowserAsync(checkoutUrl);
  });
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

  if (!isValidMinAmountVnd(amountVnd)) {
    throw new Error(`Số tiền tối thiểu ${formatMinAmountVnd()}.`);
  }

  const orderCode = makePayOsOrderCode();

  const { returnUrl, cancelUrl } = getPayOsRedirectUrls();

  /** Nội dung thanh toán PayOS (QR / app ngân hàng): ASCII + mã để đối chiếu với PayOS & ví. */
  const description = `CastNow ${orderCode}`;

  await registerPayOsTopupSession(userId, orderCode, amountVnd);

  const { checkoutUrl } = await payosCreateCheckoutLink({
    orderCode,
    amount: Math.round(amountVnd),
    description,
    returnUrl,
    cancelUrl,
  });

  await openPayOsCheckoutPage(checkoutUrl, returnUrl);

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
