/**
 * Bổ sung cấu hình động: Mapbox Maven trên Android cần secret Downloads (sk.…)
 * qua RNMAPBOX_MAPS_DOWNLOAD_TOKEN trên EAS / .env — xem docs/mapbox-castnow.md.
 * Nội dung tĩnh vẫn nằm trong app.json.
 *
 * expo-updates: native cần `runtimeVersion` là chuỗi (EXUpdatesRuntimeVersion).
 * Trong `app.json` dùng chuỗi trùng `version`; khi tăng bản store, tăng cả hai (hoặc chỉ `version` và để hàm dưới đọc policy appVersion).
 *
 * `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN`: nạp từ `.env` (nếu chưa có trong process) và đưa vào `extra`
 * để runtime đọc qua `expo-constants` (tránh lúc bundle `process.env` bị rỗng).
 */
const fs = require("fs");
const path = require("path");

/** Nạp `.env` — không ghi đè biến đã có (EAS / shell giữ ưu tiên). */
function loadDotEnvFromProjectRoot() {
  const envPath = path.join(__dirname, ".env");
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, "utf8");
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

loadDotEnvFromProjectRoot();

function resolveRuntimeVersion(config) {
  const rt = config.runtimeVersion;
  if (typeof rt === "string" && rt.trim() !== "") {
    return rt.trim();
  }
  if (rt && typeof rt === "object" && rt.policy === "appVersion") {
    return String(config.version ?? "1.0.0");
  }
  /** Không trả về object `{ policy }` — native expo-updates cần chuỗi (tránh warn "valid runtime version"). */
  return String(config.version ?? "1.0.0");
}

module.exports = ({ config }) => {
  const runtimeVersion = resolveRuntimeVersion(config);
  const mapboxPk = (process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN ?? "").trim();

  let next = {
    ...config,
    runtimeVersion,
    extra: {
      ...(config.extra || {}),
      ...(mapboxPk ? { EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN: mapboxPk } : {}),
    },
  };

  const dl = process.env.RNMAPBOX_MAPS_DOWNLOAD_TOKEN?.trim();
  if (!dl || !Array.isArray(next.plugins)) {
    return next;
  }

  const plugins = next.plugins.map((entry) => {
    if (Array.isArray(entry) && entry[0] === "@rnmapbox/maps") {
      return [
        "@rnmapbox/maps",
        {
          ...(entry[1] || {}),
          RNMapboxMapsDownloadToken: dl,
        },
      ];
    }
    return entry;
  });

  return { ...next, plugins };
};
