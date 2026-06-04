-- Lưu prefs khu vực casting của đối tác (JSON giống app) để notify / server khớp lọc phường-xã trên máy.
alter table public.worker_profiles
  add column if not exists partner_casting_area jsonb;

comment on column public.worker_profiles.partner_casting_area is
  'CastNow partner saved service area (wards by province). Synced from app; used with job address for targeted new-job notify.';
