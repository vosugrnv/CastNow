-- Snapshot marketplace cần avatar khách / đối tác chào giá.
-- Client custom phone auth thường là role `anon` — không đọc được `profiles` (policy chỉ `authenticated`).
-- RPC security definer chỉ trả id + avatar_url cho user đã tham gia marketplace (tin hoặc chào giá).

create or replace function public.app_profile_avatars_for_ids(p_ids uuid[])
returns table (id uuid, avatar_url text)
language sql
stable
security definer
set search_path = public
as $$
  select p.id,
         nullif(trim(coalesce(p.avatar_url, '')), '') as avatar_url
  from public.profiles p
  where p.id = any(coalesce(p_ids, '{}'::uuid[]))
    and (
      exists (select 1 from public.marketplace_job_bids b where b.worker_id = p.id)
      or exists (select 1 from public.marketplace_job_posts j where j.customer_id = p.id)
    );
$$;

comment on function public.app_profile_avatars_for_ids(uuid[]) is
  'Avatar công khai cho user có trong marketplace (chủ tin hoặc đã chào giá). Gọi từ getMarketplaceSnapshot khi client là anon.';

revoke all on function public.app_profile_avatars_for_ids(uuid[]) from public;
grant execute on function public.app_profile_avatars_for_ids(uuid[]) to anon, authenticated;
