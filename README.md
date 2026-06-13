# CastNow (Expo)

Ứng dụng kết nối người đăng tuyển với mẫu ảnh và ekip chụp — đặt lịch chụp minh bạch.

## Run locally

1. Install dependencies:

```bash
npm install
```

2. Start development server:

```bash
npm run start
```

3. Run on device/simulator:

```bash
npm run android
npm run ios
npm run web
```

Trên **macOS**, `npm run android` tự dùng JDK của Android Studio (hoặc JDK từ `/usr/libexec/java_home`) để Gradle không báo *Unable to locate a Java Runtime*, và **nếu chưa có máy/emulator** sẽ thử bật **AVD đầu tiên** trong SDK (tránh lỗi *No Android connected device found*). Nếu vẫn lỗi, chạy trực tiếp: `bash scripts/run-android-with-studio-jdk.sh`.

**Không nên** gõ thẳng `npx expo run:android` trên Mac khi chưa bật emulator — hãy dùng **`npm run android`** để script lo JDK/SDK + emulator.

### Development build (Mapbox, push, v.v.)

**Expo Go không đủ** cho `@rnmapbox/maps` và một số native module — cần **dev client** đã build native.

| Nền tảng | Lần đầu (cài app `com.castnow` lên máy/emulator) | Sau đó |
|----------|---------------------------------------------------|--------|
| **iOS** | `npm run ios` (đã làm) | Metro → phím **`i`** hoặc mở Simulator |
| **Android** | **`npm run android`** (bắt buộc ít nhất 1 lần sau `expo prebuild`) | Metro → phím **`a`** — *chỉ hoạt động sau khi APK dev đã được cài* |

**macOS — vẫn báo thiếu Java / SDK:** `npm run android` đã cố gắng set JDK + SDK giống `android:studio`. Nếu vẫn lỗi, chạy thủ công `bash scripts/run-android-with-studio-jdk.sh` và đảm bảo đã cài **Android Studio** (SDK trong SDK Manager) hoặc **JDK 17+** ([Adoptium](https://adoptium.net)) + biến môi trường tùy chọn:

```bash
export JAVA_HOME=$(/usr/libexec/java_home -v 17 2>/dev/null || /usr/libexec/java_home)
export ANDROID_HOME="$HOME/Library/Android/sdk"
```

(`npm run android:studio` gọi cùng script bash — giữ lại cho ai muốn gõ rõ tên lệnh.)

Nếu Gradle báo **`SDK location not found`**: cài **Android SDK** trong Android Studio (SDK Manager), hoặc đặt `ANDROID_HOME` trỏ tới thư mục có thư mục con `platforms/`.

Nếu Metro báo **`No development build (com.castnow) for this project is installed`**: trong thư mục project chạy **`npm run android`** (script sẽ tự mở AVD nếu chưa có thiết bị — cần đã tạo ít nhất một Virtual Device trong Android Studio). Hoặc mở sẵn **Android Emulator** / cắm máy (USB debugging) rồi chạy lại.

**Hai terminal:** một chạy `npm run start:devclient`, một chạy `npm run android` lần đầu; sau đó chỉ cần Metro + `a`.

**Metro báo `No Android connected device found` khi bấm `a`:** trên macOS, `npm run start:devclient` đã tự thêm `~/Library/Android/sdk` vào `PATH` (qua `scripts/start-devclient.cjs`). Nếu bạn chạy `expo start` thẳng tay mà không qua script, hãy thêm vào `~/.zshrc`:

```bash
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="$PATH:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator"
```

Rồi mở lại terminal, bật **AVD** (Android Studio → Device Manager) hoặc cắm máy thật, kiểm tra `adb devices` có thiết bị trước khi bấm `a`.

**Lỗi `Failed to connect to /192.168.x.x:8081` trên Android dev client:** `npm run start:devclient` giờ tự chạy `adb reverse tcp:8081` và bật `--localhost` khi có thiết bị adb — bundle qua `http://localhost:8081` (ổn định trên emulator). Nếu vẫn dùng IP LAN (máy thật chỉ Wi-Fi), thử `npm run start:devclient:tunnel` hoặc cắm USB và đảm bảo `adb devices` có máy.

## Project entry

- `index.ts` registers the app root
- `App.tsx` is the main screen component

## Địa chỉ đã lưu (Supabase)

- Chạy migration **`036_user_addresses_note.sql`** trên project Supabase để thêm cột `note` (ghi chú giao hàng) và đồng bộ với app. Xem `supabase/RUN_ORDER.txt`.
