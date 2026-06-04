-- App CastNow dùng anon key + supabase.rpc('app_update_job_translations', ...) — migration 021 chỉ grant authenticated/service_role.
-- Bổ sung anon (cùng mô hình security definer như các RPC app_* khác).

grant execute on function public.app_update_job_translations(uuid, text, text, text, text) to anon, authenticated;

notify pgrst, 'reload schema';
