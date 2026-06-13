# Mapbox trong CastNow (Expo)

Ứng dụng dùng **`@rnmapbox/maps`** (Mapbox Maps SDK cho iOS/Android). **Không chạy trong Expo Go** — cần **dev client** hoặc **EAS Build**.

## Bước nhanh

1. Tài khoản Mapbox: [mapbox.com](https://www.mapbox.com/) → **Access tokens** → tạo token **public** (bắt đầu bằng `pk.`).
2. Thêm vào `.env` **và** trên Expo (EAS) — file `.env` **không** được gửi lên cloud build:
   - `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN=pk....` (Geocoding gợi ý địa chỉ + bản đồ trong app). Trên [expo.dev](https://expo.dev) → Project → **Environment variables** → thêm cùng tên cho môi trường **preview** / **production** (hoặc *Sensitive* nếu bạn muốn ẩn trong log — vẫn là token public `pk.`).
   - **`RNMAPBOX_MAPS_DOWNLOAD_TOKEN=sk....`** — token **secret** Mapbox với quyền **DOWNLOADS:READ** (Gradle Android tải SDK từ `api.mapbox.com`). Nếu thiếu, EAS thường báo *Gradle build failed* / không resolve `com.mapbox.maps:...`.
3. Plugin đã cấu hình trong `app.json`:
   - `["@rnmapbox/maps", { "RNMapboxMapsVersion": "11.20.1" }]` — khớp phiên bản native ghi trong `node_modules/@rnmapbox/maps/package.json` (`mapbox.ios` / `mapbox.android`).
4. Build lại native:
   - `npx expo prebuild --clean` rồi `npx expo run:ios` / `run:android`, hoặc
   - `eas build` (preview/production).

## Hành vi trong app

- **`LocationMapPreview`**: iOS/Android có token → bản đồ Mapbox tĩnh + ghim; nút «Mở trong Maps» vẫn có.
- **Địa chỉ đặt lịch** (màn thêm / sửa): gợi ý Mapbox khi gõ + ghim từ geocode khi có token; không token thì tọa độ khu vực mặc định (xem `booking` trong code).
- **`CastingSeekingScreen`** (sau «Đăng tin casting»): bản đồ tĩnh + hiệu ứng quét, thông tin tài khoản, danh sách **chào giá** cập nhật theo `MarketplaceContext`.
- Không có token → chỉ nút mở Google Maps / Apple Maps (không crash).
- **Web**: luôn nút mở Maps ngoài (không tải Mapbox GL trong bundle này).

## EAS Build — Android (Gradle)

- Trên Expo: **Environment variables** → môi trường trùng profile build (`preview` / `production`) → thêm secret **`RNMAPBOX_MAPS_DOWNLOAD_TOKEN`** (giá trị `sk.…`, scope **Downloads**).
- Repo dùng `app.config.js`: nếu biến này có trên worker EAS, nó được gắn vào plugin `@rnmapbox/maps` lúc `prebuild` (ghi `MAPBOX_DOWNLOADS_TOKEN` trong `gradle.properties` sinh ra trên server).
- Kiểm tra nhanh (thay `sk.…`): `curl -sI -u mapbox:sk.… "https://api.mapbox.com/downloads/v2/releases/maven/com/mapbox/maps/android-ndk27/11.20.1/android-ndk27-11.20.1.pom"` — cần HTTP **200**, không phải **401**.

## Điều khoản Mapbox

Giữ logo/attribution mặc định của Mapbox trên map (đã bật theo SDK). Tuỳ chọn tắt telemetry: tài liệu Mapbox cho iOS/Android.
