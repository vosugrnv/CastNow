-- CastNow — sau migration 001–014 (và 011 đối tác): củng cố quyền gọi RPC + NOTIFY PostgREST.
-- Lưu ý thứ tự file: 015 chạy TRƯỚC 017/019/021/23 — chỉ GRANT các hàm đã tồn tại tại thời điểm này.
-- Chữ ký app_submit_partner_application: 12 đối số (011) — sau 017 thêm tham số thứ 13; grant mới nằm trong 017/020.
-- NOTIFY ở cuối file là **SQL Postgres** — chạy trong SQL Editor hoặc `npm run supabase:reload-pgrst`, không gõ trong terminal zsh.

-- Quyền gọi RPC từ app (JWT anon hoặc authenticated). GRANT lặp lại là an toàn.
grant execute on function public.app_sign_up_phone(text, text, text) to anon, authenticated;
grant execute on function public.app_sign_in_phone(text, text) to anon, authenticated;
grant execute on function public.app_get_user_profile(uuid) to anon, authenticated;
grant execute on function public.app_update_customer_profile(uuid, text, text, text) to anon, authenticated;

grant execute on function public.app_customer_wallet_summary(uuid) to anon, authenticated;
grant execute on function public.app_customer_wallet_transactions(uuid, int) to anon, authenticated;

grant execute on function public.app_payos_register_session(uuid, bigint, numeric) to anon, authenticated;

grant execute on function public.app_submit_partner_application(
  uuid, text, text, text, text, integer, integer, integer, text, text, integer, integer
) to anon, authenticated;
grant execute on function public.app_list_partner_applications_for_admin(uuid, text) to anon, authenticated;
grant execute on function public.app_review_partner_application(uuid, uuid, boolean, text) to anon, authenticated;

-- app_set_push_token (023), app_update_job_translations (021), marketplace escrow/settle (019+) — đã có GRANT trong từng migration tương ứng.

-- Bắt PostgREST (REST API) tải lại schema — khắc phục "Could not find the function ... in the schema cache"
notify pgrst, 'reload schema';

-- Nếu vẫn lỗi trên app sau vài phút:
-- Dashboard → Project Settings → API → kiểm tra "Exposed schemas" có `public`.
-- Hoặc tạo issue / hỗ trợ Supabase (hiếm khi NOTIFY không áp dụng ngay).
