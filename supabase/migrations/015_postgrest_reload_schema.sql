-- CastNow — sau khi đã chạy đủ migration: ép API PostgREST nhận RPC mới + củng cố quyền gọi (anon / authenticated).
-- Chạy trong SQL Editor (hoặc `supabase db push` nếu thêm file này vào repo).

-- Quyền gọi RPC từ app (JWT anon hoặc authenticated). GRANT lặp lại là an toàn.
grant execute on function public.app_sign_up_phone(text, text, text) to anon, authenticated;
grant execute on function public.app_sign_in_phone(text, text) to anon, authenticated;
grant execute on function public.app_get_user_profile(uuid) to anon, authenticated;
grant execute on function public.app_update_customer_profile(uuid, text, text, text) to anon, authenticated;

grant execute on function public.app_customer_wallet_summary(uuid) to anon, authenticated;
grant execute on function public.app_customer_wallet_transactions(uuid, int) to anon, authenticated;

grant execute on function public.app_payos_register_session(uuid, bigint, numeric) to anon, authenticated;

grant execute on function public.app_submit_partner_application(
  uuid, text, text, text, text, integer, integer, integer, text, text, integer, integer, text
) to anon, authenticated;
grant execute on function public.app_list_partner_applications_for_admin(uuid, text) to anon, authenticated;
grant execute on function public.app_review_partner_application(uuid, uuid, boolean, text) to anon, authenticated;

grant execute on function public.app_set_push_token(uuid, text) to anon, authenticated;

grant execute on function public.app_update_job_translations(uuid, text, text, text, text) to anon, authenticated;

grant execute on function public.app_marketplace_pay_escrow_and_publish(
  uuid, text, text, text, text, text, text, text, text, double precision, double precision, text, text, numeric
) to anon, authenticated;

grant execute on function public.app_marketplace_settle_completed_job(uuid, uuid) to anon, authenticated;

-- Bắt PostgREST (REST API) tải lại schema — khắc phục "Could not find the function ... in the schema cache"
notify pgrst, 'reload schema';

-- Nếu vẫn lỗi trên app sau vài phút:
-- Dashboard → Project Settings → API → kiểm tra "Exposed schemas" có `public`.
-- Hoặc tạo issue / hỗ trợ Supabase (hiếm khi NOTIFY không áp dụng ngay).
