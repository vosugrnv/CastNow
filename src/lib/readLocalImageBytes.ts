import { File } from "expo-file-system";

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const normalized = base64.replace(/^data:[^;]+;base64,/, "").replace(/\s/g, "");
  if (typeof globalThis.atob === "function") {
    const binary = globalThis.atob(normalized);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }

  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let bufferLength = Math.floor((normalized.length * 3) / 4);
  if (normalized.endsWith("==")) bufferLength -= 2;
  else if (normalized.endsWith("=")) bufferLength -= 1;

  const bytes = new Uint8Array(bufferLength);
  let p = 0;
  for (let i = 0; i < normalized.length; i += 4) {
    const enc1 = chars.indexOf(normalized[i]);
    const enc2 = chars.indexOf(normalized[i + 1]);
    const enc3 = chars.indexOf(normalized[i + 2]);
    const enc4 = chars.indexOf(normalized[i + 3]);
    bytes[p++] = (enc1 << 2) | (enc2 >> 4);
    if (enc3 !== 64 && p < bufferLength) bytes[p++] = ((enc2 & 15) << 4) | (enc3 >> 2);
    if (enc4 !== 64 && p < bufferLength) bytes[p++] = ((enc3 & 3) << 6) | enc4;
  }
  return bytes.buffer;
}

function readArrayBufferViaXhr(uri: string): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.onload = () => {
      const blob = xhr.response as Blob | null;
      if (!blob) {
        reject(new Error("Không đọc được ảnh từ thiết bị."));
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        if (reader.result instanceof ArrayBuffer && reader.result.byteLength > 0) {
          resolve(reader.result);
          return;
        }
        reject(new Error("Ảnh trống hoặc không đọc được từ thiết bị."));
      };
      reader.onerror = () => reject(new Error("Không đọc được ảnh từ thiết bị."));
      reader.readAsArrayBuffer(blob);
    };
    xhr.onerror = () => reject(new Error("Không đọc được ảnh từ thiết bị."));
    xhr.responseType = "blob";
    xhr.open("GET", uri, true);
    xhr.send();
  });
}

async function readArrayBufferViaLegacyBase64(uri: string): Promise<ArrayBuffer> {
  const legacy = await import("expo-file-system/legacy");
  const base64 = await legacy.readAsStringAsync(uri, {
    encoding: legacy.EncodingType.Base64,
  });
  const buf = base64ToArrayBuffer(base64);
  if (buf.byteLength === 0) {
    throw new Error("Ảnh trống hoặc không đọc được từ thiết bị.");
  }
  return buf;
}

/**
 * Đọc bytes ảnh từ URI local (file://, content://, ph://) hoặc remote.
 * Tránh `fetch(file://…)` — hay gây "Network request failed" trên React Native.
 */
export async function readLocalImageArrayBuffer(uri: string): Promise<ArrayBuffer> {
  const trimmed = uri.trim();
  if (!trimmed) {
    throw new Error("missing_image_uri");
  }

  const lower = trimmed.toLowerCase();
  if (lower.startsWith("http://") || lower.startsWith("https://")) {
    const res = await fetch(trimmed);
    if (!res.ok) {
      throw new Error(`Không tải được ảnh (${res.status}). Kiểm tra kết nối mạng.`);
    }
    return res.arrayBuffer();
  }

  const attempts: Array<() => Promise<ArrayBuffer>> = [
    async () => {
      const file = new File(trimmed);
      const buf = await file.arrayBuffer();
      if (buf.byteLength === 0) throw new Error("empty_image");
      return buf;
    },
    () => readArrayBufferViaLegacyBase64(trimmed),
    () => readArrayBufferViaXhr(trimmed),
  ];

  let lastErr: unknown;
  for (const attempt of attempts) {
    try {
      return await attempt();
    } catch (e) {
      lastErr = e;
    }
  }

  if (lastErr instanceof Error && lastErr.message && lastErr.message !== "empty_image") {
    throw lastErr;
  }
  throw new Error(
    "Không đọc được ảnh trên thiết bị. Hãy chọn lại ảnh từ thư viện hoặc chụp ảnh mới.",
  );
}
