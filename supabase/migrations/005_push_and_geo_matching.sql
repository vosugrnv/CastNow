-- Add push token storage and geo-matching fields for marketplace jobs.

alter table public.profiles
  add column if not exists push_token text;

alter table public.worker_profiles
  add column if not exists current_lat double precision,
  add column if not exists current_lng double precision,
  add column if not exists location_updated_at timestamptz;

alter table public.marketplace_job_posts
  add column if not exists lat double precision,
  add column if not exists lng double precision;

create index if not exists idx_profiles_push_token_not_null
  on public.profiles(push_token)
  where push_token is not null;

create index if not exists idx_worker_profiles_geo
  on public.worker_profiles(current_lat, current_lng)
  where current_lat is not null and current_lng is not null;

create index if not exists idx_marketplace_job_posts_geo
  on public.marketplace_job_posts(lat, lng)
  where lat is not null and lng is not null;
