/**
 * Expo push token phải là `ExponentPushToken[opaque]`.
 * Một số bản ghi DB có lỗi thủ công / cũ dạng `ExponentPushToken[[...]]` — FCM/APNs không gửi được.
 */
export function normalizeExpoPushToken(raw: string | null | undefined): string {
  let t = typeof raw === "string" ? raw.trim() : "";
  while (t.startsWith("ExponentPushToken[[") && t.endsWith("]]")) {
    t = `ExponentPushToken[${t.slice("ExponentPushToken[[".length, -2)}]`;
  }
  return t;
}
