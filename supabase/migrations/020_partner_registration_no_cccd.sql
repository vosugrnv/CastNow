-- Đăng ký đối tác: không bắt buộc số / ảnh CCCD (chỉ ảnh chân dung).

alter table public.partner_applications
  alter column citizen_id drop not null,
  alter column citizen_id set default '',
  alter column id_card_url drop not null;

drop function if exists public.app_submit_partner_application(
  uuid, text, text, text, text, integer, integer, integer, text, text, integer, integer, text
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
    coalesce(nullif(trim(p_id_card_url), ''), p_portrait_url),
    trim(p_full_name),
    coalesce(nullif(trim(p_citizen_id), ''), ''),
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

notify pgrst, 'reload schema';
