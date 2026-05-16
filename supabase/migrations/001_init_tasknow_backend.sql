-- CastNow core backend schema (profiles, bookings, wallet, community, custom phone RPC + auth trigger)
-- Covers: users (customer/worker), bookings, chat, wallet & transactions, community posts.

create extension if not exists "pgcrypto";

-- Enums
do $$
begin
  if not exists (select 1 from pg_type where typname = 'app_role') then
    create type public.app_role as enum ('customer', 'worker', 'admin');
  end if;
  if not exists (select 1 from pg_type where typname = 'booking_status') then
    create type public.booking_status as enum (
      'pending',
      'matched',
      'confirmed',
      'in_progress',
      'completed',
      'cancelled'
    );
  end if;
  if not exists (select 1 from pg_type where typname = 'wallet_transaction_type') then
    create type public.wallet_transaction_type as enum (
      'topup',
      'withdrawal',
      'booking_income',
      'booking_payment',
      'refund',
      'adjustment'
    );
  end if;
  if not exists (select 1 from pg_type where typname = 'transaction_status') then
    create type public.transaction_status as enum ('pending', 'processing', 'succeeded', 'failed', 'cancelled');
  end if;
  if not exists (select 1 from pg_type where typname = 'message_type') then
    create type public.message_type as enum ('text', 'image', 'system');
  end if;
end $$;

-- Timestamp helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Custom phone auth + profile
create table if not exists public.app_users (
  id uuid primary key default gen_random_uuid(),
  phone text not null unique,
  password_hash text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_app_users_updated_at
before update on public.app_users
for each row execute function public.set_updated_at();

create table if not exists public.profiles (
  id uuid primary key,
  role public.app_role not null default 'customer',
  full_name text,
  phone text unique,
  avatar_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create table if not exists public.customer_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  loyalty_points integer not null default 0,
  default_address text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_customer_profiles_updated_at
before update on public.customer_profiles
for each row execute function public.set_updated_at();

create table if not exists public.worker_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  bio text,
  skills text[] not null default '{}',
  service_areas text[] not null default '{}',
  rating numeric(3,2) not null default 5.00,
  total_jobs integer not null default 0,
  is_online boolean not null default false,
  is_verified boolean not null default false,
  bank_name text,
  bank_account_no text,
  bank_account_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_worker_profiles_updated_at
before update on public.worker_profiles
for each row execute function public.set_updated_at();

create table if not exists public.user_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  label text,
  contact_name text,
  contact_phone text,
  address_line text not null,
  ward text,
  district text,
  city text,
  lat double precision,
  lng double precision,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_user_addresses_user_id on public.user_addresses(user_id);
create trigger trg_user_addresses_updated_at
before update on public.user_addresses
for each row execute function public.set_updated_at();

-- Service catalog
create table if not exists public.service_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.service_categories(id) on delete set null,
  name text not null unique,
  description text,
  base_price numeric(14,2) not null default 0,
  duration_minutes integer,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Booking
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  booking_code text unique default concat('BK-', upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))),
  customer_id uuid not null references public.profiles(id) on delete restrict,
  worker_id uuid references public.profiles(id) on delete set null,
  service_id uuid references public.services(id) on delete set null,
  status public.booking_status not null default 'pending',
  scheduled_start_at timestamptz not null,
  scheduled_end_at timestamptz,
  address_text text not null,
  note text,
  subtotal_amount numeric(14,2) not null default 0,
  platform_fee numeric(14,2) not null default 0,
  discount_amount numeric(14,2) not null default 0,
  total_amount numeric(14,2) not null default 0,
  cancelled_reason text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_bookings_customer_id on public.bookings(customer_id);
create index if not exists idx_bookings_worker_id on public.bookings(worker_id);
create index if not exists idx_bookings_status on public.bookings(status);
create index if not exists idx_bookings_scheduled_start_at on public.bookings(scheduled_start_at);

create trigger trg_bookings_updated_at
before update on public.bookings
for each row execute function public.set_updated_at();

create table if not exists public.booking_status_history (
  id bigserial primary key,
  booking_id uuid not null references public.bookings(id) on delete cascade,
  from_status public.booking_status,
  to_status public.booking_status not null,
  changed_by uuid references public.profiles(id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists idx_booking_status_history_booking_id
  on public.booking_status_history(booking_id, created_at desc);

create or replace function public.log_booking_status_change()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.booking_status_history (booking_id, to_status, changed_by, note)
    values (new.id, new.status, auth.uid(), 'booking_created');
    return new;
  end if;

  if old.status is distinct from new.status then
    insert into public.booking_status_history (booking_id, from_status, to_status, changed_by)
    values (new.id, old.status, new.status, auth.uid());
  end if;

  return new;
end;
$$;

drop trigger if exists trg_booking_status_history_insert on public.bookings;
create trigger trg_booking_status_history_insert
after insert or update on public.bookings
for each row execute function public.log_booking_status_change();

-- Chat
create table if not exists public.chat_conversations (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid unique references public.bookings(id) on delete cascade,
  customer_id uuid not null references public.profiles(id) on delete cascade,
  worker_id uuid not null references public.profiles(id) on delete cascade,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chat_conversations_participants_check check (customer_id <> worker_id)
);

create index if not exists idx_chat_conversations_customer_id on public.chat_conversations(customer_id);
create index if not exists idx_chat_conversations_worker_id on public.chat_conversations(worker_id);

create trigger trg_chat_conversations_updated_at
before update on public.chat_conversations
for each row execute function public.set_updated_at();

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.chat_conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  message_type public.message_type not null default 'text',
  content text,
  media_url text,
  created_at timestamptz not null default now(),
  constraint chat_messages_content_check check (
    (message_type = 'text' and content is not null) or
    (message_type in ('image', 'system'))
  )
);

create index if not exists idx_chat_messages_conversation_id
  on public.chat_messages(conversation_id, created_at desc);

create or replace function public.bump_conversation_last_message()
returns trigger
language plpgsql
as $$
begin
  update public.chat_conversations
  set last_message_at = new.created_at
  where id = new.conversation_id;
  return new;
end;
$$;

drop trigger if exists trg_chat_messages_bump_conversation on public.chat_messages;
create trigger trg_chat_messages_bump_conversation
after insert on public.chat_messages
for each row execute function public.bump_conversation_last_message();

-- Wallet
create table if not exists public.wallets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles(id) on delete cascade,
  available_balance numeric(14,2) not null default 0,
  pending_balance numeric(14,2) not null default 0,
  currency text not null default 'VND',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_wallets_updated_at
before update on public.wallets
for each row execute function public.set_updated_at();

create table if not exists public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  wallet_id uuid not null references public.wallets(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete set null,
  tx_type public.wallet_transaction_type not null,
  status public.transaction_status not null default 'pending',
  amount numeric(14,2) not null check (amount > 0),
  fee_amount numeric(14,2) not null default 0,
  net_amount numeric(14,2) generated always as (amount - fee_amount) stored,
  external_ref text,
  note text,
  metadata jsonb not null default '{}'::jsonb,
  applied_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_wallet_transactions_owner_id on public.wallet_transactions(owner_id, created_at desc);
create index if not exists idx_wallet_transactions_wallet_id on public.wallet_transactions(wallet_id, created_at desc);
create index if not exists idx_wallet_transactions_status on public.wallet_transactions(status);

create trigger trg_wallet_transactions_updated_at
before update on public.wallet_transactions
for each row execute function public.set_updated_at();

create table if not exists public.withdrawal_requests (
  id uuid primary key default gen_random_uuid(),
  wallet_transaction_id uuid not null unique references public.wallet_transactions(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  bank_name text not null,
  bank_account_no text not null,
  bank_account_name text not null,
  processed_by uuid references public.profiles(id) on delete set null,
  processed_at timestamptz,
  admin_note text,
  created_at timestamptz not null default now()
);

create or replace function public.apply_wallet_transaction()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'succeeded' and new.applied_at is null then
    if new.tx_type in ('topup', 'booking_income', 'refund', 'adjustment') then
      update public.wallets
      set available_balance = available_balance + new.net_amount
      where id = new.wallet_id;
    elsif new.tx_type in ('withdrawal', 'booking_payment') then
      update public.wallets
      set available_balance = available_balance - new.net_amount
      where id = new.wallet_id;
    end if;

    new.applied_at = now();
  end if;

  return new;
end;
$$;

drop trigger if exists trg_wallet_transactions_apply on public.wallet_transactions;
create trigger trg_wallet_transactions_apply
before update on public.wallet_transactions
for each row execute function public.apply_wallet_transaction();

-- Community
create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  topic text not null,
  title text,
  content text not null,
  images text[] not null default '{}',
  is_pinned boolean not null default false,
  like_count integer not null default 0,
  comment_count integer not null default 0,
  share_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_community_posts_author_id on public.community_posts(author_id);
create index if not exists idx_community_posts_topic on public.community_posts(topic);
create index if not exists idx_community_posts_created_at on public.community_posts(created_at desc);

create trigger trg_community_posts_updated_at
before update on public.community_posts
for each row execute function public.set_updated_at();

create table if not exists public.community_post_reactions (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (post_id, user_id)
);

create table if not exists public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_community_comments_post_id on public.community_comments(post_id, created_at desc);
create trigger trg_community_comments_updated_at
before update on public.community_comments
for each row execute function public.set_updated_at();

create table if not exists public.community_post_saves (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (post_id, user_id)
);

create or replace function public.refresh_post_counters()
returns trigger
language plpgsql
as $$
declare
  target_post_id uuid;
begin
  target_post_id := coalesce(new.post_id, old.post_id);

  update public.community_posts p
  set like_count = (
        select count(*)::int from public.community_post_reactions r where r.post_id = target_post_id
      ),
      comment_count = (
        select count(*)::int from public.community_comments c where c.post_id = target_post_id
      )
  where p.id = target_post_id;

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_reactions_refresh_post on public.community_post_reactions;
create trigger trg_reactions_refresh_post
after insert or delete on public.community_post_reactions
for each row execute function public.refresh_post_counters();

drop trigger if exists trg_comments_refresh_post on public.community_comments;
create trigger trg_comments_refresh_post
after insert or delete on public.community_comments
for each row execute function public.refresh_post_counters();

-- Auto-create profile + wallet on auth signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.phone, new.raw_user_meta_data ->> 'phone'),
    coalesce((new.raw_user_meta_data ->> 'role')::public.app_role, 'customer')
  )
  on conflict (id) do nothing;

  insert into public.wallets (owner_id)
  values (new.id)
  on conflict (owner_id) do nothing;

  insert into public.customer_profiles (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
exception
  when others then
    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Custom auth RPCs: phone + password without Supabase Phone Auth
create or replace function public.normalize_app_phone(p_phone text)
returns text
language plpgsql
immutable
as $$
declare
  v_trimmed text := trim(coalesce(p_phone, ''));
  v_digits text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
begin
  if v_digits = '' then
    return '';
  end if;

  if left(v_trimmed, 1) = '+' then
    if left(v_digits, 2) = '84' then
      return '0' || substr(v_digits, 3);
    end if;
    return '+' || v_digits;
  end if;

  if left(v_digits, 2) = '84' then
    return '0' || substr(v_digits, 3);
  end if;

  return v_digits;
end;
$$;

create or replace function public.app_sign_up_phone(
  p_phone text,
  p_password text,
  p_full_name text default ''
)
returns table (
  auth_uid uuid,
  phone_number text,
  display_name text,
  role text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_phone text := public.normalize_app_phone(p_phone);
  v_user_id uuid;
begin
  if v_phone = '' then
    raise exception 'invalid_phone';
  end if;

  if length(coalesce(p_password, '')) < 6 then
    raise exception 'password_too_short';
  end if;

  if exists (select 1 from public.app_users where phone = v_phone) then
    raise exception 'phone_already_registered';
  end if;

  insert into public.app_users (phone, password_hash)
  values (v_phone, crypt(p_password, gen_salt('bf')))
  returning id into v_user_id;

  insert into public.profiles (id, full_name, phone, role)
  values (v_user_id, nullif(trim(coalesce(p_full_name, '')), ''), v_phone, 'customer')
  on conflict (id) do update
  set full_name = excluded.full_name,
      phone = excluded.phone,
      role = excluded.role;

  insert into public.wallets (owner_id)
  values (v_user_id)
  on conflict (owner_id) do nothing;

  insert into public.customer_profiles (user_id)
  values (v_user_id)
  on conflict (user_id) do nothing;

  return query
  select
    p.id as auth_uid,
    p.phone as phone_number,
    coalesce(p.full_name, '') as display_name,
    p.role::text as role,
    p.created_at
  from public.profiles p
  where p.id = v_user_id;
end;
$$;

create or replace function public.app_sign_in_phone(
  p_phone text,
  p_password text
)
returns table (
  auth_uid uuid,
  phone_number text,
  display_name text,
  role text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_phone text := public.normalize_app_phone(p_phone);
  v_user_id uuid;
begin
  select u.id
  into v_user_id
  from public.app_users u
  where u.phone = v_phone
    and u.is_active = true
    and u.password_hash = crypt(coalesce(p_password, ''), u.password_hash);

  if v_user_id is null then
    return;
  end if;

  return query
  select
    p.id as auth_uid,
    p.phone as phone_number,
    coalesce(p.full_name, '') as display_name,
    p.role::text as role,
    p.created_at
  from public.profiles p
  where p.id = v_user_id;
end;
$$;

create or replace function public.app_get_user_profile(p_user_id uuid)
returns table (
  auth_uid uuid,
  phone_number text,
  display_name text,
  role text,
  created_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select
    p.id as auth_uid,
    p.phone as phone_number,
    coalesce(p.full_name, '') as display_name,
    p.role::text as role,
    p.created_at
  from public.profiles p
  where p.id = p_user_id
  limit 1;
$$;

-- RLS
alter table public.app_users enable row level security;
alter table public.profiles enable row level security;
alter table public.customer_profiles enable row level security;
alter table public.worker_profiles enable row level security;
alter table public.user_addresses enable row level security;
alter table public.service_categories enable row level security;
alter table public.services enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_status_history enable row level security;
alter table public.chat_conversations enable row level security;
alter table public.chat_messages enable row level security;
alter table public.wallets enable row level security;
alter table public.wallet_transactions enable row level security;
alter table public.withdrawal_requests enable row level security;
alter table public.community_posts enable row level security;
alter table public.community_post_reactions enable row level security;
alter table public.community_comments enable row level security;
alter table public.community_post_saves enable row level security;

revoke all on public.app_users from anon, authenticated;
grant execute on function public.app_sign_up_phone(text, text, text) to anon, authenticated;
grant execute on function public.app_sign_in_phone(text, text) to anon, authenticated;
grant execute on function public.app_get_user_profile(uuid) to anon, authenticated;

-- Profiles
drop policy if exists "profiles_select_authenticated" on public.profiles;
create policy "profiles_select_authenticated"
on public.profiles for select
to authenticated
using (true);

drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self"
on public.profiles for insert
to authenticated
with check (id = auth.uid());

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self"
on public.profiles for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid());

-- Customer/worker profile + addresses
drop policy if exists "customer_profiles_self_rw" on public.customer_profiles;
create policy "customer_profiles_self_rw"
on public.customer_profiles for all
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists "worker_profiles_select_all" on public.worker_profiles;
create policy "worker_profiles_select_all"
on public.worker_profiles for select
to authenticated
using (true);

drop policy if exists "worker_profiles_self_rw" on public.worker_profiles;
create policy "worker_profiles_self_rw"
on public.worker_profiles for all
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists "user_addresses_self_rw" on public.user_addresses;
create policy "user_addresses_self_rw"
on public.user_addresses for all
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

-- Catalog
drop policy if exists "service_categories_read_all" on public.service_categories;
create policy "service_categories_read_all"
on public.service_categories for select
to authenticated
using (true);

drop policy if exists "services_read_all" on public.services;
create policy "services_read_all"
on public.services for select
to authenticated
using (true);

-- Bookings
drop policy if exists "bookings_select_related" on public.bookings;
create policy "bookings_select_related"
on public.bookings for select
to authenticated
using (customer_id = auth.uid() or worker_id = auth.uid());

drop policy if exists "bookings_insert_customer" on public.bookings;
create policy "bookings_insert_customer"
on public.bookings for insert
to authenticated
with check (customer_id = auth.uid());

drop policy if exists "bookings_update_related" on public.bookings;
create policy "bookings_update_related"
on public.bookings for update
to authenticated
using (customer_id = auth.uid() or worker_id = auth.uid())
with check (customer_id = auth.uid() or worker_id = auth.uid());

drop policy if exists "booking_history_select_related" on public.booking_status_history;
create policy "booking_history_select_related"
on public.booking_status_history for select
to authenticated
using (
  exists (
    select 1
    from public.bookings b
    where b.id = booking_id
      and (b.customer_id = auth.uid() or b.worker_id = auth.uid())
  )
);

-- Chat
drop policy if exists "chat_conversations_select_participants" on public.chat_conversations;
create policy "chat_conversations_select_participants"
on public.chat_conversations for select
to authenticated
using (customer_id = auth.uid() or worker_id = auth.uid());

drop policy if exists "chat_conversations_insert_participant" on public.chat_conversations;
create policy "chat_conversations_insert_participant"
on public.chat_conversations for insert
to authenticated
with check (customer_id = auth.uid() or worker_id = auth.uid());

drop policy if exists "chat_messages_select_participants" on public.chat_messages;
create policy "chat_messages_select_participants"
on public.chat_messages for select
to authenticated
using (
  exists (
    select 1 from public.chat_conversations c
    where c.id = conversation_id
      and (c.customer_id = auth.uid() or c.worker_id = auth.uid())
  )
);

drop policy if exists "chat_messages_insert_sender_participant" on public.chat_messages;
create policy "chat_messages_insert_sender_participant"
on public.chat_messages for insert
to authenticated
with check (
  sender_id = auth.uid() and
  exists (
    select 1 from public.chat_conversations c
    where c.id = conversation_id
      and (c.customer_id = auth.uid() or c.worker_id = auth.uid())
  )
);

-- Wallet
drop policy if exists "wallets_select_owner" on public.wallets;
create policy "wallets_select_owner"
on public.wallets for select
to authenticated
using (owner_id = auth.uid());

drop policy if exists "wallet_transactions_select_owner" on public.wallet_transactions;
create policy "wallet_transactions_select_owner"
on public.wallet_transactions for select
to authenticated
using (owner_id = auth.uid());

drop policy if exists "wallet_transactions_insert_owner" on public.wallet_transactions;
create policy "wallet_transactions_insert_owner"
on public.wallet_transactions for insert
to authenticated
with check (owner_id = auth.uid());

drop policy if exists "withdrawal_requests_select_owner" on public.withdrawal_requests;
create policy "withdrawal_requests_select_owner"
on public.withdrawal_requests for select
to authenticated
using (owner_id = auth.uid());

drop policy if exists "withdrawal_requests_insert_owner" on public.withdrawal_requests;
create policy "withdrawal_requests_insert_owner"
on public.withdrawal_requests for insert
to authenticated
with check (owner_id = auth.uid());

-- Community
drop policy if exists "community_posts_read_all" on public.community_posts;
create policy "community_posts_read_all"
on public.community_posts for select
to authenticated
using (true);

drop policy if exists "community_posts_insert_self" on public.community_posts;
create policy "community_posts_insert_self"
on public.community_posts for insert
to authenticated
with check (author_id = auth.uid());

drop policy if exists "community_posts_update_self" on public.community_posts;
create policy "community_posts_update_self"
on public.community_posts for update
to authenticated
using (author_id = auth.uid())
with check (author_id = auth.uid());

drop policy if exists "community_posts_delete_self" on public.community_posts;
create policy "community_posts_delete_self"
on public.community_posts for delete
to authenticated
using (author_id = auth.uid());

drop policy if exists "community_reactions_rw_self" on public.community_post_reactions;
create policy "community_reactions_rw_self"
on public.community_post_reactions for all
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists "community_comments_read_all" on public.community_comments;
create policy "community_comments_read_all"
on public.community_comments for select
to authenticated
using (true);

drop policy if exists "community_comments_rw_self" on public.community_comments;
create policy "community_comments_rw_self"
on public.community_comments for all
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists "community_post_saves_rw_self" on public.community_post_saves;
create policy "community_post_saves_rw_self"
on public.community_post_saves for all
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

-- Seed core catalog data
insert into public.service_categories (name, description)
values
  ('Dọn dẹp', 'Dịch vụ dọn dẹp và tổng vệ sinh'),
  ('Điện lạnh', 'Vệ sinh và sửa chữa thiết bị điện lạnh'),
  ('Nội thất', 'Lắp ráp và thi công nội thất')
on conflict (name) do nothing;

insert into public.services (name, category_id, base_price, duration_minutes, description)
select
  s.name,
  c.id,
  s.base_price,
  s.duration_minutes,
  s.description
from (
  values
    ('Dọn dẹp theo giờ', 'Dọn dẹp', 250000::numeric, 120, 'Dọn dẹp nhà theo giờ'),
    ('Tổng vệ sinh', 'Dọn dẹp', 650000::numeric, 240, 'Tổng vệ sinh chuyên sâu'),
    ('Vệ sinh máy lạnh', 'Điện lạnh', 300000::numeric, 90, 'Vệ sinh máy lạnh tại nhà'),
    ('Lắp ráp nội thất', 'Nội thất', 450000::numeric, 180, 'Lắp ráp tủ, bàn, ghế')
) as s(name, category_name, base_price, duration_minutes, description)
join public.service_categories c on c.name = s.category_name
on conflict (name) do nothing;
