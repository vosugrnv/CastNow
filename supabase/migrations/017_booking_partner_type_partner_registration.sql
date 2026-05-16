-- Đặt lịch: đối tượng đặt (mẫu / nghiệp) + giữ nguyên hạng mục buổi chụp.
alter table public.marketplace_job_posts
  add column if not exists provider_type text;

alter table public.marketplace_job_posts
  add column if not exists service_category text;

alter table public.marketplace_job_posts
  drop constraint if exists marketplace_job_posts_provider_type_chk;

alter table public.marketplace_job_posts
  add constraint marketplace_job_posts_provider_type_chk
  check (
    provider_type is null
    or provider_type in ('model', 'photographer')
  );

comment on column public.marketplace_job_posts.provider_type is 'Đối tượng khách đặt: model | photographer.';
comment on column public.marketplace_job_posts.service_category is 'Hạng mục buổi chụp (ví dụ Chụp studio) — giữ text hiển thị category.';

-- Đơn đăng ký đối tác: vai tròng đăng ký.
alter table public.partner_applications
  add column if not exists registration_kind text;

update public.partner_applications
set registration_kind = 'model'
where registration_kind is null or trim(registration_kind) = '';

alter table public.partner_applications
  alter column registration_kind set default 'model';

alter table public.partner_applications
  alter column registration_kind set not null;

alter table public.partner_applications
  drop constraint if exists partner_applications_registration_kind_chk;

alter table public.partner_applications
  add constraint partner_applications_registration_kind_chk
  check (registration_kind in ('model', 'photographer'));

comment on column public.partner_applications.registration_kind is 'Đăng ký là mẫu ảnh hoặc nhiếp ảnh gia.';

drop function if exists public.app_submit_partner_application(
  uuid, text, text, text, text, integer, integer, integer, text, text, integer, integer
);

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
  p_experience_months integer,
  p_registration_kind text default 'model'
)
returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_id uuid;
  v_role public.app_role;
  v_kind text;
begin
  if p_user_id is null then
    raise exception 'invalid_user';
  end if;

  v_kind := lower(trim(coalesce(p_registration_kind, 'model')));
  if v_kind not in ('model', 'photographer') then
    v_kind := 'model';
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
    experience_months,
    registration_kind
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
    coalesce(p_experience_months, 0),
    v_kind::text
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
  uuid, text, text, text, text, integer, integer, integer, text, text, integer, integer, text
) to anon, authenticated;

-- Phải DROP trước: thêm cột registration_kind đổi kiểu RETURNS table — CREATE OR REPLACE không đủ.
drop function if exists public.app_list_partner_applications_for_admin(uuid, text);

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
  registration_kind text,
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
    a.registration_kind::text,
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
