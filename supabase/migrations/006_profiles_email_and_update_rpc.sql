-- Optional email trên profiles + RPC cập nhật hồ sơ khách cho custom phone auth (anon gọi RPC security definer).

alter table public.profiles
  add column if not exists email text;

comment on column public.profiles.email is 'Email nhận biên nhận / liên hệ (không dùng đăng nhập).';

-- Đổi RETURNS TABLE ⇒ PG không cho CREATE OR REPLACE; drop theo đúng signature rồi tạo lại.
drop function if exists public.app_update_customer_profile(uuid, text, text, text);
drop function if exists public.app_get_user_profile(uuid);
drop function if exists public.app_sign_in_phone(text, text);
drop function if exists public.app_sign_up_phone(text, text, text);

create function public.app_sign_up_phone(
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
  created_at timestamptz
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
  select
    p.id as auth_uid,
    p.phone as phone_number,
    coalesce(p.full_name, '') as display_name,
    coalesce(p.email, '') as email,
    coalesce(p.avatar_url, '') as avatar_url,
    p.role::text as role,
    p.created_at
  from public.profiles p
  where p.id = v_user_id;
end;
$$;

create function public.app_sign_in_phone(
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
  created_at timestamptz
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
  select
    p.id as auth_uid,
    p.phone as phone_number,
    coalesce(p.full_name, '') as display_name,
    coalesce(p.email, '') as email,
    coalesce(p.avatar_url, '') as avatar_url,
    p.role::text as role,
    p.created_at
  from public.profiles p
  where p.id = v_user_id;
end;
$$;

create function public.app_get_user_profile(p_user_id uuid)
returns table (
  auth_uid uuid,
  phone_number text,
  display_name text,
  email text,
  avatar_url text,
  role text,
  created_at timestamptz
)
language sql
security definer
set search_path = public, extensions
as $$
  select
    p.id as auth_uid,
    p.phone as phone_number,
    coalesce(p.full_name, '') as display_name,
    coalesce(p.email, '') as email,
    coalesce(p.avatar_url, '') as avatar_url,
    p.role::text as role,
    p.created_at
  from public.profiles p
  where p.id = p_user_id
  limit 1;
$$;

create function public.app_update_customer_profile(
  p_user_id uuid,
  p_full_name text,
  p_email text,
  p_avatar_url text
)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_email text := nullif(trim(lower(coalesce(p_email, ''))), '');
begin
  if p_user_id is null then
    return;
  end if;

  if v_email is not null and length(v_email) > 320 then
    raise exception 'email_too_long';
  end if;

  update public.profiles
  set
    full_name = nullif(trim(coalesce(p_full_name, '')), ''),
    email = v_email,
    avatar_url = nullif(trim(coalesce(p_avatar_url, '')), ''),
    updated_at = now()
  where id = p_user_id;
end;
$$;

grant execute on function public.app_update_customer_profile(uuid, text, text, text) to anon, authenticated;

-- Giữ quyền gọi sau khi replace function (an toàn trên các bản PG)
grant execute on function public.app_sign_up_phone(text, text, text) to anon, authenticated;
grant execute on function public.app_sign_in_phone(text, text) to anon, authenticated;
grant execute on function public.app_get_user_profile(uuid) to anon, authenticated;
