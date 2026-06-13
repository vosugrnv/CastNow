-- Chính sách phiên bản native tối thiểu: app đọc (anon) và so với expo-application; dưới ngưỡng → bắt buộc mở store.
-- Chỉnh giá trị sau mỗi lần phát hành build store mới (semver và/hoặc mã build).

create table if not exists public.app_native_version_policy (
  id smallint primary key default 1 check (id = 1),
  min_semver_android text not null default '1.0.0',
  min_semver_ios text not null default '1.0.0',
  min_android_version_code int,
  min_ios_build_number int,
  android_store_url text,
  ios_store_url text,
  updated_at timestamptz not null default now()
);

comment on table public.app_native_version_policy is
  'Một dòng id=1: ngưỡng tối thiểu native; app so với expo-application và chặn UI nếu cũ hơn.';

insert into public.app_native_version_policy (
  id,
  min_semver_android,
  min_semver_ios,
  min_android_version_code,
  min_ios_build_number,
  android_store_url,
  ios_store_url
)
values (
  1,
  '1.0.0',
  '1.0.0',
  null,
  null,
  'https://play.google.com/store/apps/details?id=com.castnow',
  'https://apps.apple.com/app/id6761297457'
)
on conflict (id) do nothing;

alter table public.app_native_version_policy enable row level security;

drop policy if exists "app_native_version_policy_select_anon" on public.app_native_version_policy;
create policy "app_native_version_policy_select_anon"
on public.app_native_version_policy
for select
to anon, authenticated
using (id = 1);

grant select on public.app_native_version_policy to anon, authenticated;
