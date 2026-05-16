-- Phiên nạp PayOS: khách đăng ký (register) sau khi tạo payment link + server xác nhận qua Edge Function.

create table if not exists public.payos_topup_sessions (
  order_code bigint primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  amount numeric(14, 2) not null check (amount > 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_payos_topup_sessions_user_created
  on public.payos_topup_sessions (user_id, created_at desc);

-- Không expose qua API; chỉ RPC / service_role chỉnh tay.
alter table public.payos_topup_sessions disable row level security;

revoke all on public.payos_topup_sessions from public, anon, authenticated;

grant select on table public.payos_topup_sessions to service_role;

comment on table public.payos_topup_sessions is 'Map order_code PayOS → user + số tiền dự kiến (finalize qua Edge Function).';

create or replace function public.app_payos_register_session(p_user_id uuid, p_order_code bigint, p_amount numeric)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_user_id is null or p_order_code is null or coalesce(p_amount, 0) <= 0 then
    raise exception 'invalid_payos_session';
  end if;

  insert into public.payos_topup_sessions (order_code, user_id, amount)
  values (p_order_code, p_user_id, p_amount)
  on conflict (order_code) do nothing;
end;
$$;

grant execute on function public.app_payos_register_session(uuid, bigint, numeric) to anon, authenticated;

-- Chỉ service_role / backend (Edge) gọi — tránh anon tự ý cộng tiền.
create or replace function public.app_payos_credit_wallet_if_new(
  p_user_id uuid,
  p_amount numeric,
  p_external_ref text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_wallet_id uuid;
begin
  if p_user_id is null or coalesce(p_amount, 0) <= 0 or nullif(trim(coalesce(p_external_ref, '')), '') is null then
    raise exception 'invalid_credit';
  end if;

  if exists (select 1 from public.wallet_transactions t where t.external_ref = p_external_ref) then
    return false;
  end if;

  select w.id into v_wallet_id from public.wallets w where w.owner_id = p_user_id limit 1;
  if v_wallet_id is null then
    insert into public.wallets (owner_id) values (p_user_id) returning id into v_wallet_id;
  end if;

  insert into public.wallet_transactions (
    wallet_id,
    owner_id,
    tx_type,
    status,
    amount,
    fee_amount,
    note,
    external_ref,
    applied_at
  )
  values (
    v_wallet_id,
    p_user_id,
    'topup',
    'succeeded',
    p_amount,
    0,
    'Nạp tiền qua PayOS',
    p_external_ref,
    now()
  );

  update public.wallets
  set available_balance = available_balance + p_amount,
      updated_at = now()
  where id = v_wallet_id;

  return true;
end;
$$;

revoke execute on function public.app_payos_credit_wallet_if_new(uuid, numeric, text) from anon, authenticated, public;

grant execute on function public.app_payos_credit_wallet_if_new(uuid, numeric, text) to service_role;
