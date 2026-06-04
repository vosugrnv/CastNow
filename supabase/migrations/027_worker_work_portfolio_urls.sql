-- Album công việc đối tác (URL ảnh public) — hiển thị cho người đăng tuyển xem hồ sơ công khai.

alter table public.worker_profiles
  add column if not exists work_portfolio_urls text[] not null default '{}';

comment on column public.worker_profiles.work_portfolio_urls is
  'Danh sách URL ảnh album công việc (hồ sơ đối tác), hiển thị công khai cho khách xem chào giá.';
