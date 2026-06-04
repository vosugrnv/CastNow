# Supabase backend — CastNow

Schema và RPC trong `supabase/migrations/` khớp với app React Native **CastNow** (đặt lịch / marketplace / ví / partner).

Migration nền: `supabase/migrations/001_init_tasknow_backend.sql` (tên file giữ `tasknow` lịch sử; nội dung dùng cho CastNow).

**Lỗi đăng ký:** `Could not find the function public.app_sign_up_phone` — project remote chưa có RPC đăng ký SĐT. Có 2 hướng:

1. **Khuyến nghị production:** chạy migration `013_ensure_phone_auth_rpc.sql` (SQL Editor hoặc `supabase db push`).
2. **App vẫn chạy ngay (dev):** từ bản code mới, app tự **fallback sang Supabase Auth** (email nội bộ `u{số}@castnow.phone` + mật khẩu). Cần trên Supabase: chạy `014_ensure_handle_new_user_trigger.sql` (trigger tạo `profiles` khi có user Auth) và trong **Authentication → Providers → Email** tắt **Confirm email** (môi trường dev).

## 0) Chạy gì trên Supabase project (quan trọng)

Có **hai kiểu** project:

### A) Project Supabase **mới / trống** (chưa từng chạy migration CastNow)

Trong Dashboard → **SQL** → New query: chạy **lần lượt từng file** trong thư mục `supabase/migrations/` (mở file trong repo, copy toàn bộ, Run), **đúng thứ tự số**:


| Thứ tự | File                                       | Ghi chú ngắn                                                                           |
| ------ | ------------------------------------------ | -------------------------------------------------------------------------------------- |
| 1      | `001_init_tasknow_backend.sql`             | Schema nền + RPC phone bản đầu + RLS + trigger `handle_new_user`                       |
| 2      | `002_seed_demo_data_function.sql`          | *Tuỳ chọn* — chỉ cần nếu muốn hàm seed demo; chạy seed sau cần user trong `auth.users` |
| 3      | `003_custom_phone_auth.sql`                | Chuẩn hoá phone + RPC đăng ký/đăng nhập (pgcrypto `extensions`)                        |
| 4      | `004_marketplace_jobs_flow.sql`            | Marketplace jobs/bids/messages/notifications                                           |
| 5      | `005_push_and_geo_matching.sql`            | Push token + geo worker                                                                |
| 6      | `006_profiles_email_and_update_rpc.sql`    | Email profile + RPC cập nhật khách                                                     |
| 7      | `007_avatar_storage_bucket.sql`            | Bucket ảnh đại diện Storage                                                            |
| 8      | `008_app_customer_wallet_read_rpc.sql`     | RPC đọc ví                                                                             |
| 9      | `009_payos_topup.sql`                      | PayOS / nạp ví (nếu dùng)                                                              |
| 10     | `010_pgcrypto_search_path_phone_auth.sql`  | Đồng bộ RPC phone với `crypt()` an toàn                                                |
| 11     | `011_partner_applications.sql`             | Đơn đăng ký partner                                                                    |
| 12     | `012_customer_tasker_links_promotions.sql` | Liên kết khách–đối tác + promotions                                                        |
| 13     | `013_ensure_phone_auth_rpc.sql`            | *An toàn chạy lại* — đảm bảo RPC phone + `NOTIFY pgrst`                                |
| 14     | `014_ensure_handle_new_user_trigger.sql`   | *An toàn chạy lại* — trigger Auth → `profiles` + ví (cho fallback Auth trong app)      |
| 15     | `015_postgrest_reload_schema.sql`          | **Sau khi cập nhật RPC:** GRANT lại + `NOTIFY pgrst` để API nhận hàm mới               |


Sau bước 1 và 3 (tối thiểu), RPC `app_sign_up_phone` đã có. Các bước 4–12 theo tính năng bạn dùng trong app.

**Cài đặt Auth (Dashboard):** Authentication → Providers → **Email** → tắt **Confirm email** cho môi trường dev (app fallback Auth cần session ngay sau đăng ký).

### B) Project **đã có dữ liệu** nhưng app báo thiếu RPC / đăng ký lỗi

Chạy lần lượt (SQL Editor), an toàn idempotent:

1. `010_pgcrypto_search_path_phone_auth.sql` — nếu chưa chạy bao giờ
2. `013_ensure_phone_auth_rpc.sql`
3. `014_ensure_handle_new_user_trigger.sql`

Rồi trong **SQL** chạy một dòng (tải lại schema API):

```sql
notify pgrst, 'reload schema';
```

Hoặc chạy toàn bộ file `**015_postgrest_reload_schema.sql**` (GRANT lại các RPC CastNow + `NOTIFY`).

---

Danh sách cùng nội dung lưu trong file: `supabase/RUN_ORDER.txt`.

## 1) Cài Supabase CLI

- macOS (Homebrew): `brew install supabase/tap/supabase`
- hoặc xem hướng dẫn chính thức: [Supabase CLI](https://supabase.com/docs/guides/cli)

## 2) Đăng nhập và link project

```bash
supabase login
supabase link --project-ref <your-project-ref>
```

## 3) Apply migration lên remote

```bash
supabase db push
```

Hoặc local dev:

```bash
supabase start
supabase db reset
```

## 4) Những module đã có trong schema

- **User & Role**: `profiles`, `customer_profiles`, `worker_profiles`, `user_addresses`
- **Booking**: `service_categories`, `services`, `bookings`, `booking_status_history`
- **Chat**: `chat_conversations`, `chat_messages`
- **Wallet & Transaction**: `wallets`, `wallet_transactions`, `withdrawal_requests`
- **Community**: `community_posts`, `community_post_reactions`, `community_comments`, `community_post_saves`

## 5) Trigger quan trọng

- Tạo user mới trong `auth.users` => tự tạo `profiles`, `wallets`, `customer_profiles`
- Update `bookings.status` => tự ghi `booking_status_history`
- Insert `chat_messages` => tự cập nhật `chat_conversations.last_message_at`
- Update `wallet_transactions.status = succeeded` => tự cộng/trừ số dư ví
- Reaction/comment bài cộng đồng => tự cập nhật `like_count`, `comment_count`

## 6) RLS

RLS đã bật cho toàn bộ bảng nghiệp vụ.

- User chỉ đọc/sửa dữ liệu của chính mình ở các bảng cá nhân (ví, giao dịch, địa chỉ,...)
- Booking/chat chỉ truy cập khi là participant (khách hoặc đối tác liên quan)
- Community cho phép đọc toàn bộ (authenticated), nhưng chỉ sửa/xóa nội dung do chính user tạo

## 7) Gợi ý production tiếp theo

- Tách policy admin bằng custom claim JWT (`app_role = admin`)
- Dùng Edge Functions cho cổng thanh toán nạp tiền
- Dùng Realtime cho bảng `chat_messages`, `bookings`, `wallet_transactions`
- Thêm audit logs cho các thao tác nhạy cảm (rút tiền, hoàn tiền)

## 8) Seed dữ liệu demo (remote)

Migration `002_seed_demo_data_function.sql` tạo hàm:

```sql
select public.seed_demo_data('<customer_user_uuid>', '<worker_user_uuid>');
```

### Cách lấy UUID user:

1. Vào Supabase Dashboard → `Authentication` → `Users`
2. Copy 2 user id:
  - 1 user làm customer
  - 1 user làm worker

### Chạy seed:

```bash
supabase db push
```

Sau đó vào SQL Editor của Supabase và chạy:

```sql
select public.seed_demo_data(
  '00000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000002'
);
```

Hàm sẽ tạo dữ liệu demo **CastNow** (casting / chụp ảnh) cho:

- Profile khách + e-kip (worker)
- Booking (lookbook / casting), chat trao đổi buổi chụp
- Ví + giao dịch mẫu
- Bài cộng đồng + bình luận
- Wallet + transaction nạp/rút/thu nhập
- Community posts + comments + reactions

