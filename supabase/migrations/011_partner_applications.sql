-- Partner đăng ký: lưu hồ sơ, admin duyệt → role worker + worker_profiles.

do $$
begin
  if not exists (select 1 from pg_type where typname = 'partner_application_status') then
    create type public.partner_application_status as enum ('pending', 'approved', 'rejected');
  end if;
end $$;

alter table public.profiles
  add column if not exists partner_role_approved_at timestamptz;

create table if not exists public.partner_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  status public.partner_application_status not null default 'pending',
  portrait_url text not null,
  id_card_url text not null,
  full_name text not null,
  citizen_id text not null,
  birth_day smallint not null,
  birth_month smallint not null,
  birth_year smallint not null,
  expertise_id text not null,
  expertise_title text not null,
  experience_years integer not null default 0,
  experience_months integer not null default 0,
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete set null,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists uq_partner_applications_one_pending_per_user
  on public.partner_applications (user_id)
  where (status = 'pending');

create index if not exists idx_partner_applications_status_submitted
  on public.partner_applications (status, submitted_at desc);

drop trigger if exists trg_partner_applications_updated_at on public.partner_applications;
create trigger trg_partner_applications_updated_at
before update on public.partner_applications
for each row execute function public.set_updated_at();

alter table public.partner_applications enable row level security;

revoke all on table public.partner_applications from anon, authenticated;

-- Đồng bộ app_get_user_profile (thêm trạng thái đơn partner mới nhất).
drop function if exists public.app_get_user_profile(uuid);

create or replace function public.app_get_user_profile(p_user_id uuid)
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
  partner_role_approved_at timestamptz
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
    p.created_at,
    pa.id as partner_application_id,
    pa.status::text as partner_application_status,
    p.partner_role_approved_at
  from public.profiles p
  left join lateral (
    select a.id, a.status
    from public.partner_applications a
    where a.user_id = p.id
    order by a.submitted_at desc, a.created_at desc
    limit 1
  ) pa on true
  where p.id = p_user_id
  limit 1;
$$;

grant execute on function public.app_get_user_profile(uuid) to anon, authenticated;

-- Gửi / cập nhật đơn (chỉ khi chưa có đơn pending và profile chưa là worker).
create or replace function public.app_submit_partner_application(
  p_user_id uuid,
  p_portrait_url text,
  p_id_card_url text,
  p_full_name text,
  p_citizen_id text,
  p_birth_day integer,
  p_birth_month integer,
  p_birth_year integer,
  p_expertise_id text,
  p_expertise_title text,
  p_experience_years integer,
  p_experience_months integer
)
returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_id uuid;
  v_role public.app_role;
begin
  if p_user_id is null then
    raise exception 'invalid_user';
  end if;

  select role into v_role from public.profiles where id = p_user_id;
  if v_role is null then
    raise exception 'profile_not_found';
  end if;
  if v_role = 'worker' then
    raise exception 'already_worker';
  end if;

  if exists (
    select 1 from public.partner_applications
    where user_id = p_user_id and status = 'pending'
  ) then
    raise exception 'already_pending';
  end if;

  insert into public.partner_applications (
    user_id,
    status,
    portrait_url,
    id_card_url,
    full_name,
    citizen_id,
    birth_day,
    birth_month,
    birth_year,
    expertise_id,
    expertise_title,
    experience_years,
    experience_months
  )
  values (
    p_user_id,
    'pending',
    p_portrait_url,
    p_id_card_url,
    trim(p_full_name),
    trim(p_citizen_id),
    p_birth_day::smallint,
    p_birth_month::smallint,
    p_birth_year::smallint,
    trim(p_expertise_id),
    trim(p_expertise_title),
    coalesce(p_experience_years, 0),
    coalesce(p_experience_months, 0)
  )
  returning id into v_id;

  update public.profiles
  set
    full_name = case
      when trim(coalesce(p_full_name, '')) <> '' then trim(p_full_name)
      else full_name
    end,
    updated_at = now()
  where id = p_user_id;

  return v_id;
end;
$$;

grant execute on function public.app_submit_partner_application(
  uuid, text, text, text, text, integer, integer, integer, text, text, integer, integer
) to anon, authenticated;

-- Danh sách đơn (admin).
create or replace function public.app_list_partner_applications_for_admin(
  p_admin_id uuid,
  p_status text default 'pending'
)
returns table (
  id uuid,
  user_id uuid,
  applicant_phone text,
  full_name text,
  citizen_id text,
  birth_day integer,
  birth_month integer,
  birth_year integer,
  expertise_id text,
  expertise_title text,
  experience_years integer,
  experience_months integer,
  portrait_url text,
  id_card_url text,
  status text,
  submitted_at timestamptz,
  rejection_reason text
)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_role public.app_role;
begin
  select role into v_role from public.profiles where id = p_admin_id;
  if v_role is distinct from 'admin'::public.app_role then
    raise exception 'not_admin';
  end if;

  return query
  select
    a.id,
    a.user_id,
    coalesce(p.phone, '') as applicant_phone,
    a.full_name,
    a.citizen_id,
    a.birth_day::integer,
    a.birth_month::integer,
    a.birth_year::integer,
    a.expertise_id,
    a.expertise_title,
    a.experience_years,
    a.experience_months,
    a.portrait_url,
    a.id_card_url,
    a.status::text,
    a.submitted_at,
    a.rejection_reason
  from public.partner_applications a
  join public.profiles p on p.id = a.user_id
  where (
    coalesce(trim(p_status), '') = ''
    or a.status::text = trim(p_status)
  )
  order by a.submitted_at desc;
end;
$$;

grant execute on function public.app_list_partner_applications_for_admin(uuid, text) to anon, authenticated;

-- Duyệt / từ chối.
create or replace function public.app_review_partner_application(
  p_admin_id uuid,
  p_application_id uuid,
  p_approve boolean,
  p_rejection_reason text default null
)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_role public.app_role;
  v_row public.partner_applications%rowtype;
begin
  select role into v_role from public.profiles where id = p_admin_id;
  if v_role is distinct from 'admin'::public.app_role then
    raise exception 'not_admin';
  end if;

  select * into v_row from public.partner_applications where id = p_application_id for update;
  if not found then
    raise exception 'application_not_found';
  end if;
  if v_row.status is distinct from 'pending'::public.partner_application_status then
    raise exception 'already_reviewed';
  end if;

  if p_approve then
    update public.partner_applications
    set
      status = 'approved',
      reviewed_at = now(),
      reviewed_by = p_admin_id,
      rejection_reason = null,
      updated_at = now()
    where id = p_application_id;

    update public.profiles
    set
      role = 'worker',
      partner_role_approved_at = now(),
      updated_at = now()
    where id = v_row.user_id;

    insert into public.worker_profiles (user_id)
    values (v_row.user_id)
    on conflict (user_id) do nothing;
  else
    update public.partner_applications
    set
      status = 'rejected',
      reviewed_at = now(),
      reviewed_by = p_admin_id,
      rejection_reason = nullif(trim(coalesce(p_rejection_reason, '')), ''),
      updated_at = now()
    where id = p_application_id;
  end if;
end;
$$;

grant execute on function public.app_review_partner_application(uuid, uuid, boolean, text) to anon, authenticated;
        