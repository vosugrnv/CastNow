-- CastNow: đặt lại mật khẩu trong bảng app_users.
-- CHỈ gọi từ Edge Function `phone-password-reset` (service_role), sau khi server đã xác minh OTP với nhà cung cấp SMS.

create or replace function public.app_service_reset_phone_password(
  p_phone text,
  p_new_password text
)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_phone text := public.normalize_app_phone(p_phone);
  v_updated int;
begin
  if v_phone = '' then
    raise exception 'invalid_phone';
  end if;

  if length(coalesce(p_new_password, '')) < 6 then
    raise exception 'password_too_short';
  end if;

  update public.app_users
  set password_hash = crypt(p_new_password, gen_salt('bf')),
      updated_at = now()
  where phone = v_phone
    and is_active = true;

  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    raise exception 'phone_not_found';
  end if;

  return true;
end;
$$;

revoke all on function public.app_service_reset_phone_password(text, text) from public;
grant execute on function public.app_service_reset_phone_password(text, text) to service_role;
