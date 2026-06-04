-- Khôi phục đầy đủ app_get_user_profile (sau 011 một số migration đã thu gọn hàm này)
-- và thêm partner_registration_kind từ đơn partner mới nhất (model | photographer).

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
  partner_role_approved_at timestamptz,
  partner_registration_kind text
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
    p.partner_role_approved_at,
    case
      when lower(trim(coalesce(pa.registration_kind::text, ''))) = 'photographer' then 'photographer'
      else 'model'
    end as partner_registration_kind
  from public.profiles p
  left join lateral (
    select a.id, a.status, a.registration_kind
    from public.partner_applications a
    where a.user_id = p.id
    order by a.submitted_at desc, a.created_at desc
    limit 1
  ) pa on true
  where p.id = p_user_id
  limit 1;
$$;

grant execute on function public.app_get_user_profile(uuid) to anon, authenticated;
