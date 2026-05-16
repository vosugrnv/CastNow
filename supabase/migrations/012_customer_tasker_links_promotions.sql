-- Favorites / block list for customers vs workers, and in-app promotions (deals & coupon codes).

create table if not exists public.customer_tasker_links (
  customer_id uuid not null references public.profiles(id) on delete cascade,
  worker_id uuid not null references public.profiles(id) on delete cascade,
  link_type text not null check (link_type in ('favorite', 'blocked')),
  created_at timestamptz not null default now(),
  primary key (customer_id, worker_id, link_type)
);

create index if not exists idx_customer_tasker_links_customer
  on public.customer_tasker_links(customer_id, link_type, created_at desc);
create index if not exists idx_customer_tasker_links_worker_blocked
  on public.customer_tasker_links(worker_id)
  where link_type = 'blocked';

alter table public.customer_tasker_links enable row level security;

drop policy if exists "customer_tasker_links_rw_open" on public.customer_tasker_links;
create policy "customer_tasker_links_rw_open"
on public.customer_tasker_links for all
to anon, authenticated
using (true)
with check (true);

-- Promotions shown in app (deals + discount codes). Admin can edit via Supabase dashboard / SQL.
create table if not exists public.app_promotions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  promo_kind text not null check (promo_kind in ('deal', 'coupon')),
  discount_label text,
  code text,
  valid_until timestamptz,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_app_promotions_active_sort
  on public.app_promotions(is_active, sort_order asc, created_at desc);

alter table public.app_promotions enable row level security;

drop policy if exists "app_promotions_read_open" on public.app_promotions;
create policy "app_promotions_read_open"
on public.app_promotions for select
to anon, authenticated
using (is_active = true);

drop policy if exists "app_promotions_write_deny" on public.app_promotions;
-- No insert/update from app anon key by default; manage via service role in dashboard.

insert into public.app_promotions (id, title, description, promo_kind, discount_label, code, valid_until, sort_order)
values
  (
    'a1000000-0000-4000-8000-000000000001',
    'Giảm 15% đơn đầu tiên',
    'Áp dụng cho khách mới khi hoàn tất buổi chụp hoặc tin casting đầu tiên trên CastNow.',
    'deal',
    '-15%',
    null,
    now() + interval '90 days',
    1
  ),
  (
    'a1000000-0000-4000-8000-000000000002',
    'Mã CASTNOW20',
    'Giảm tối đa 50.000đ cho đơn từ 300.000đ. Nhập mã khi thanh toán hoặc khi chốt mẫu (nếu được hỗ trợ).',
    'coupon',
    '-50k',
    'CASTNOW20',
    now() + interval '60 days',
    2
  ),
  (
    'a1000000-0000-4000-8000-000000000003',
    'Ưu đãi cuối tuần',
    'Phí nền tảng ưu đãi cho các buổi chụp cuối tuần — chi tiết trong tin nhắn chốt lịch.',
    'deal',
    'Cuối tuần',
    null,
    null,
    3
  )
on conflict (id) do nothing;
