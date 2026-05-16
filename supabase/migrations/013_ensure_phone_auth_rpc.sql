-- CastNow: đảm bảo RPC đăng ký/đăng nhập số điện thoại tồn tại trên Supabase.
-- Chạy qua: Supabase Dashboard → SQL → New query → dán toàn bộ file này → Run
--   hoặc: supabase db push / migration pipeline của team.
-- Khắc phục lỗi app: "Could not find the function public.app_sign_up_phone(...) in the schema cache"

create extension if not exists pgcrypto with schema extensions;

alter table public.profiles
  add column if not exists email text;

-- Custom auth: profiles.id không bắt buộc trùng auth.users
do $$
begin
  if exists (
    select 1
    from information_schema.table_constraints
    where table_schema = 'public'
      and table_name = 'profiles'
      and constraint_name = 'profiles_id_fkey'
  ) then
    alter table public.profiles drop constraint profiles_id_fkey;
  end if;
end $$;

create table if not exists public.app_users (
  id uuid primary key default gen_random_uuid(),
  phone text not null unique,
  password_hash text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $tr$
begin
  if exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where p.proname = 'set_updated_at' and n.nspname = 'public'
  ) then
    execute 'drop trigger if exists trg_app_users_updated_at on public.app_users';
    execute 'create trigger trg_app_users_updated_at before update on public.app_users for each row execute function public.set_updated_at()';
  end if;
end $tr$;

create or replace function public.normalize_app_phone(p_phone text)
returns text
language plpgsql
immutable
as $$
declare
  v_trimmed text := trim(coalesce(p_phone, ''));
  v_digits text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
begin
  if v_digits = '' then
    return '';
  end if;

  if left(v_trimmed, 1) = '+' then
    if left(v_digits, 2) = '84' then
      return '0' || substr(v_digits, 3);
    end if;
    return '+' || v_digits;
  end if;

  if left(v_digits, 2) = '84' then
    return '0' || substr(v_digits, 3);
  end if;

  return v_digits;
end;
$$;

drop function if exists public.app_get_user_profile(uuid);
drop function if exists public.app_sign_in_phone(text, text);
drop function if exists public.app_sign_up_phone(text, text, text);
drop function if exists public.app_sign_up_phone(text, text);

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

create or replace function public.app_get_user_profile(p_user_id uuid)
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

alter table public.app_users enable row level security;
revoke all on public.app_users from anon, authenticated;
grant execute on function public.app_sign_up_phone(text, text, text) to anon, authenticated;
grant execute on function public.app_sign_in_phone(text, text) to anon, authenticated;
grant execute on function public.app_get_user_profile(uuid) to anon, authenticated;

-- Bảo PostgREST (API) nhận hàm mới ngay (Supabase hosted hỗ trợ NOTIFY này)
notify pgrst, 'reload schema';
