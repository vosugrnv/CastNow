# PayOS: iOS Simulator ổn nhưng APK Android báo “cổng thanh toán không tồn tại…”

## 1. Biến môi trường phải trùng giữa Metro và EAS

- **Simulator (iOS):** `EXPO_PUBLIC_PAYOS_*` trong file **`.env`** local (Metro nạp khi chạy).
- **APK (EAS):** cùng tên biến phải có trong **Expo → project `castnow` → Environment variables → môi trường `preview`** (hoặc đúng profile bạn build), **không** dùng trang “Account-wide environment variables” nếu bạn chưa cấu hình ở đó.

Nếu **Client ID / API Key / Checksum** trong APK **khác** bộ đang chạy trên simulator → PayOS có thể tạo link nhưng **kênh thanh toán** trên kênh merchant đó **chưa bật / tạm dừng** → đúng thông báo lỗi trên trang PayOS.

**Việc cần làm:** copy nguyên 3 giá trị từ `.env` đang chạy ổn lên EAS `preview`, rồi **build lại APK** (biến `EXPO_PUBLIC_*` đóng gói lúc build).

## 2. URL `returnUrl` / `cancelUrl`

App mặc định dùng deep link (`castnow://…` hoặc `exp://…` khi dev). PayOS khuyến nghị URL **công khai** (thường **HTTPS**).

Trong code đã hỗ trợ (tùy chọn):

| Biến | Ý nghĩa |
|------|--------|
| `EXPO_PUBLIC_PAYOS_RETURN_URL` | URL sau thanh toán thành công (HTTPS khuyến nghị) |
| `EXPO_PUBLIC_PAYOS_CANCEL_URL` | URL khi hủy |

**Phải set cả hai** cùng lúc; khai báo **trùng** trên my.payos.vn nếu dashboard yêu cầu whitelist.

## 3. Cách mở trang thanh toán trên Android

Mặc định **Android mở checkout bằng `openBrowserAsync`** (Chrome Custom Tabs), **iOS** vẫn dùng `openAuthSessionAsync` để bắt redirect tốt hơn.

- Muốn Android cũng dùng auth session (giống iOS): thêm `EXPO_PUBLIC_PAYOS_USE_AUTH_SESSION=1` trên EAS (và rebuild).
- Muốn mọi nền tảng đều mở trình duyệt ngoài: `EXPO_PUBLIC_PAYOS_FORCE_EXTERNAL_BROWSER=1`.

## 4. Expo dashboard “No builds”

Build vẫn có thể chạy từ CLI (`eas build`) mà tab Overview chưa cập nhật. Xem **Develop → Builds** trong **project** `castnow`.

## 5. Kiểm tra trên PayOS (my.payos.vn)

Đúng **Client ID** đang embed trong APK: cổng QR / VNPay / … còn **Hoạt động**, không “tạm dừng”. Nếu vẫn lỗi, gửi PayOS CSKH kèm screenshot + mã đơn (orderCode).
