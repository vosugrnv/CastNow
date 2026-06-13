-- app_sign_in_phone / app_sign_up_phone trước đây chỉ SELECT từ profiles → không có partner_application_*.
-- App map qua toUserProfileFromRpc → partner_application_status thiếu = 'none' → UI không thấy approved
-- cho đến khi (nếu có) sync app_get_user_profile chạy lại.
-- Fix: sau khi xác thực, trả cùng shape với app_get_user_profile (delegate SELECT *).

drop function if exists public.app_sign_in_phone(text, text);
drop function if exists public.app_sign_up_phone(text, text, text);

create or replace function public.app_sign_up_phone(
  p_phone text,
  p_password text,
  p_full_name text default ''
)
returns table (
  auth_uid uuid,
  phone_number text,
  display_name text,
  email text,
  avatar_url text,
  role text,
  created_at timestamptz,
  partner_application_id uuid,
  partner_application_status text,
  partner_role_approved_at timestamptz,
  partner_registration_kind text,
  partner_casting_invoices_count integer
)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_phone text := public.normalize_app_phone(p_phone);
  v_user_id uuid;
begin
  if v_phone = '' then
    raise exception 'invalid_phone';
  end if;

  if length(coalesce(p_password, '')) < 6 then
    raise exception 'password_too_short';
  end if;

  if exists (select 1 from public.app_users where phone = v_phone) then
    raise exception 'phone_already_registered';
  end if;

  insert into public.app_users (phone, password_hash)
  values (v_phone, crypt(p_password, gen_salt('bf')))
  returning id into v_user_id;

  insert into public.profiles (id, full_name, phone, role)
  values (v_user_id, nullif(trim(coalesce(p_full_name, '')), ''), v_phone, 'customer')
  on conflict (id) do update
  set full_name = excluded.full_name,
      phone = excluded.phone,
      role = excluded.role;

  insert into public.wallets (owner_id)
  values (v_user_id)
  on conflict (owner_id) do nothing;

  insert into public.customer_profiles (user_id)
  values (v_user_id)
  on conflict (user_id) do nothing;

  return query
  select pr.*
  from public.app_get_user_profile(v_user_id) as pr;
end;
$$;

create or replace function public.app_sign_in_phone(
  p_phone text,
  p_password text
)
returns table (
  auth_uid uuid,
  phone_number text,
  display_name text,
  email text,
  avatar_url text,
  role text,
  created_at timestamptz,
  partner_application_id uuid,
  partner_application_status text,
  partner_role_approved_at timestamptz,
  partner_registration_kind text,
  partner_casting_invoices_count integer
)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_phone text := public.normalize_app_phone(p_phone);
  v_user_id uuid;
begin
  select u.id
  into v_user_id
  from public.app_users u
  where u.phone = v_phone
    and u.is_active = true
    and u.password_hash = crypt(coalesce(p_password, ''), u.password_hash);

  if v_user_id is null then
    return;
  end if;

  return query
  select pr.*
  from public.app_get_user_profile(v_user_id) as pr;
end;
$$;

grant execute on function public.app_sign_up_phone(text, text, text) to anon, authenticated;
grant execute on function public.app_sign_in_phone(text, text) to anon, authenticated;

notify pgrst, 'reload schema';
