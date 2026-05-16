-- Marketplace flow: customer post job -> nearby workers bid/chat -> customer approves -> invoice created

do $$
begin
  if not exists (select 1 from pg_type where typname = 'marketplace_job_status') then
    create type public.marketplace_job_status as enum ('open', 'assigned', 'completed');
  end if;
  if not exists (select 1 from pg_type where typname = 'marketplace_sender_role') then
    create type public.marketplace_sender_role as enum ('customer', 'worker');
  end if;
end $$;

create table if not exists public.marketplace_job_posts (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete cascade,
  service_title text not null,
  customer_name text not null,
  customer_phone text,
  address_label text not null,
  address_detail text not null,
  city text not null,
  schedule_text text not null,
  note text,
  status public.marketplace_job_status not null default 'open',
  assigned_worker_id uuid references public.profiles(id) on delete set null,
  assigned_worker_name text,
  selected_bid_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_marketplace_job_posts_customer_id
  on public.marketplace_job_posts(customer_id, created_at desc);
create index if not exists idx_marketplace_job_posts_city
  on public.marketplace_job_posts(lower(city), status);

drop trigger if exists trg_marketplace_job_posts_updated_at on public.marketplace_job_posts;
create trigger trg_marketplace_job_posts_updated_at
before update on public.marketplace_job_posts
for each row execute function public.set_updated_at();

create table if not exists public.marketplace_job_bids (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.marketplace_job_posts(id) on delete cascade,
  worker_id uuid not null references public.profiles(id) on delete cascade,
  worker_name text not null,
  worker_city text,
  quote_amount numeric(14,2) not null check (quote_amount > 0),
  intro_message text,
  approved boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (job_id, worker_id)
);

create index if not exists idx_marketplace_job_bids_job_id
  on public.marketplace_job_bids(job_id, created_at asc);
create index if not exists idx_marketplace_job_bids_worker_id
  on public.marketplace_job_bids(worker_id, created_at desc);

drop trigger if exists trg_marketplace_job_bids_updated_at on public.marketplace_job_bids;
create trigger trg_marketplace_job_bids_updated_at
before update on public.marketplace_job_bids
for each row execute function public.set_updated_at();

alter table public.marketplace_job_posts
  drop constraint if exists marketplace_job_posts_selected_bid_id_fkey;
alter table public.marketplace_job_posts
  add constraint marketplace_job_posts_selected_bid_id_fkey
  foreign key (selected_bid_id)
  references public.marketplace_job_bids(id)
  on delete set null;

create table if not exists public.marketplace_job_messages (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.marketplace_job_posts(id) on delete cascade,
  worker_id uuid not null references public.profiles(id) on delete cascade,
  sender_role public.marketplace_sender_role not null,
  sender_name text not null,
  message_text text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_marketplace_job_messages_job_worker
  on public.marketplace_job_messages(job_id, worker_id, created_at asc);

create table if not exists public.marketplace_job_invoices (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null unique references public.marketplace_job_posts(id) on delete cascade,
  worker_id uuid not null references public.profiles(id) on delete cascade,
  customer_name text not null,
  worker_name text not null,
  service_title text not null,
  amount numeric(14,2) not null check (amount > 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_marketplace_job_invoices_worker_id
  on public.marketplace_job_invoices(worker_id, created_at desc);

-- Optional push/event log for app-side fanout (nearby workers by city)
create table if not exists public.app_notifications (
  id uuid primary key default gen_random_uuid(),
  target_user_id uuid references public.profiles(id) on delete cascade,
  target_city text,
  event_type text not null,
  title text not null,
  body text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists idx_app_notifications_target_user_id
  on public.app_notifications(target_user_id, created_at desc);
create index if not exists idx_app_notifications_target_city
  on public.app_notifications(lower(target_city), created_at desc);

alter table public.marketplace_job_posts enable row level security;
alter table public.marketplace_job_bids enable row level security;
alter table public.marketplace_job_messages enable row level security;
alter table public.marketplace_job_invoices enable row level security;
alter table public.app_notifications enable row level security;

-- NOTE: current mobile app uses custom phone auth (not auth.users session).
-- Keep anon-access policies for compatibility; tighten these once auth.uid is available.
drop policy if exists "marketplace_job_posts_rw_open" on public.marketplace_job_posts;
create policy "marketplace_job_posts_rw_open"
on public.marketplace_job_posts for all
to anon, authenticated
using (true)
with check (true);

drop policy if exists "marketplace_job_bids_rw_open" on public.marketplace_job_bids;
create policy "marketplace_job_bids_rw_open"
on public.marketplace_job_bids for all
to anon, authenticated
using (true)
with check (true);

drop policy if exists "marketplace_job_messages_rw_open" on public.marketplace_job_messages;
create policy "marketplace_job_messages_rw_open"
on public.marketplace_job_messages for all
to anon, authenticated
using (true)
with check (true);

drop policy if exists "marketplace_job_invoices_read_open" on public.marketplace_job_invoices;
create policy "marketplace_job_invoices_read_open"
on public.marketplace_job_invoices for select
to anon, authenticated
using (true);

drop policy if exists "marketplace_job_invoices_insert_open" on public.marketplace_job_invoices;
create policy "marketplace_job_invoices_insert_open"
on public.marketplace_job_invoices for insert
to anon, authenticated
with check (true);

drop policy if exists "app_notifications_rw_open" on public.app_notifications;
create policy "app_notifications_rw_open"
on public.app_notifications for all
to anon, authenticated
using (true)
with check (true);
