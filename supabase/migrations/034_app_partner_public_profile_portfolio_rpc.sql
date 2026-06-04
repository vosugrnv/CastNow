-- Đọc/ghi album & hồ sơ công khai đối tác qua RPC security definer (app dùng anon key + custom phone auth, không có JWT auth.uid()).

create or replace function public.app_get_partner_public_profile(p_worker_id uuid)
returns table (
  display_name text,
  avatar_url text,
  rating numeric,
  total_jobs integer,
  is_verified boolean,
  work_portfolio_urls text[]
)
language sql
security definer
set search_path = public, extensions
as $$
  select
    coalesce(nullif(trim(coalesce(p.full_name, '')), ''), 'Partner') as display_name,
    nullif(trim(coalesce(p.avatar_url, '')), '') as avatar_url,
    coalesce(wp.rating, 5)::numeric as rating,
    coalesce(wp.total_jobs, 0)::integer as total_jobs,
    coalesce(wp.is_verified, false) as is_verified,
    coalesce(wp.work_portfolio_urls, '{}'::text[]) as work_portfolio_urls
  from public.profiles p
  left join public.worker_profiles wp on wp.user_id = p.id
  where p.id = p_worker_id
  limit 1;
$$;

create or replace function public.app_update_worker_work_portfolio(
  p_user_id uuid,
  p_urls text[]
)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if p_user_id is null then
    return;
  end if;

  insert into public.worker_profiles (user_id, work_portfolio_urls, updated_at)
  values (p_user_id, coalesce(p_urls, '{}'::text[]), now())
  on conflict (user_id) do update set
    work_portfolio_urls = excluded.work_portfolio_urls,
    updated_at = now();
end;
$$;

grant execute on function public.app_get_partner_public_profile(uuid) to anon, authenticated;
grant execute on function public.app_update_worker_work_portfolio(uuid, text[]) to anon, authenticated;
