-- Mã đơn 10 ký tự, ngân sách, thanh toán tạm giữ (escrow), quyết toán 80/20 khi hoàn thành

alter table public.marketplace_job_posts
  add column if not exists budget_total numeric(14, 2) check (budget_total is null or budget_total > 0);

alter table public.marketplace_job_posts
  add column if not exists public_code char(10);

alter table public.marketplace_job_posts
  add column if not exists payment_status text not null default 'escrow_held';

alter table public.marketplace_job_posts
  drop constraint if exists marketplace_job_posts_payment_status_chk;

alter table public.marketplace_job_posts
  add constraint marketplace_job_posts_payment_status_chk
  check (payment_status in ('pending_payment', 'escrow_held', 'released'));

create unique index if not exists uq_marketplace_job_posts_public_code
  on public.marketplace_job_posts (public_code)
  where public_code is not null;

comment on column public.marketplace_job_posts.public_code is 'Mã đơn hiển thị 10 ký tự (A-Z, 0-9), không trùng.';
comment on column public.marketplace_job_posts.payment_status is 'pending_payment | escrow_held (đã thanh toán, đăng tin) | released (đã quyết toán).';

create or replace function public.generate_marketplace_public_code()
returns char(10)
language plpgsql
as $$
declare
  chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  result text := '';
  i int;
  tries int := 0;
begin
  loop
    result := '';
    for i in 1..10 loop
      result := result || substr(chars, 1 + floor(random() * length(chars))::int, 1);
    end loop;
    exit when not exists (
      select 1 from public.marketplace_job_posts p where p.public_code = result
    );
    tries := tries + 1;
    if tries > 80 then
      raise exception 'cannot_generate_public_code';
    end if;
  end loop;
  return result;
end;
$$;

create or replace function public.app_marketplace_pay_escrow_and_publish(
  p_customer_id uuid,
  p_service_title text,
  p_provider_type text,
  p_service_category text,
  p_customer_name text,
  p_customer_phone text,
  p_address_label text,
  p_address_detail text,
  p_city text,
  p_lat double precision,
  p_lng double precision,
  p_schedule_text text,
  p_note text,
  p_budget_total numeric
)
returns public.marketplace_job_posts
language plpgsql
security definer
set search_path = public
as $$
declare
  v_wallet public.wallets%rowtype;
  v_job public.marketplace_job_posts%rowtype;
  v_code char(10);
  v_budget numeric(14, 2);
begin
  if p_customer_id is null or p_budget_total is null or p_budget_total < 50000 then
    raise exception 'invalid_input';
  end if;

  v_budget := round(p_budget_total::numeric, 0);

  insert into public.wallets (owner_id)
  values (p_customer_id)
  on conflict (owner_id) do nothing;

  select * into v_wallet from public.wallets where owner_id = p_customer_id for update;
  if v_wallet.available_balance < v_budget then
    raise exception 'insufficient_balance';
  end if;

  update public.wallets
  set available_balance = available_balance - v_budget, updated_at = now()
  where id = v_wallet.id;

  insert into public.wallet_transactions (
    wallet_id, owner_id, tx_type, status, amount, fee_amount, note, metadata, applied_at
  ) values (
    v_wallet.id,
    p_customer_id,
    'booking_payment',
    'succeeded',
    v_budget,
    0,
    'Tạm giữ ngân sách đăng tin casting',
    jsonb_build_object('kind', 'job_escrow'),
    now()
  );

  v_code := public.generate_marketplace_public_code();

  insert into public.marketplace_job_posts (
    customer_id,
    service_title,
    provider_type,
    service_category,
    customer_name,
    customer_phone,
    address_label,
    address_detail,
    city,
    lat,
    lng,
    schedule_text,
    note,
    status,
    budget_total,
    public_code,
    payment_status
  ) values (
    p_customer_id,
    p_service_title,
    nullif(p_provider_type, ''),
    nullif(p_service_category, ''),
    p_customer_name,
    coalesce(p_customer_phone, ''),
    p_address_label,
    p_address_detail,
    p_city,
    p_lat,
    p_lng,
    p_schedule_text,
    coalesce(p_note, ''),
    'open',
    v_budget,
    v_code,
    'escrow_held'
  )
  returning * into v_job;

  return v_job;
end;
$$;

create or replace function public.app_marketplace_settle_completed_job(
  p_job_id uuid,
  p_customer_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job public.marketplace_job_posts%rowtype;
  v_bid public.marketplace_job_bids%rowtype;
  v_payout numeric(14, 2);
  v_platform_fee numeric(14, 2);
  v_worker_wallet_id uuid;
begin
  select * into v_job
  from public.marketplace_job_posts
  where id = p_job_id and customer_id = p_customer_id
  for update;

  if not found then
    raise exception 'job_not_found';
  end if;
  if v_job.status <> 'assigned' then
    raise exception 'invalid_status';
  end if;
  if v_job.payment_status <> 'escrow_held' then
    raise exception 'invalid_payment_status';
  end if;
  if v_job.selected_bid_id is null or v_job.assigned_worker_id is null then
    raise exception 'no_assigned_worker';
  end if;

  select * into v_bid from public.marketplace_job_bids where id = v_job.selected_bid_id;
  if not found then
    raise exception 'bid_not_found';
  end if;

  v_payout := floor(least(v_bid.quote_amount, coalesce(v_job.budget_total, v_bid.quote_amount)) * 0.8);
  v_platform_fee := least(v_bid.quote_amount, coalesce(v_job.budget_total, v_bid.quote_amount)) - v_payout;

  if v_payout < 1 then
    raise exception 'payout_too_small';
  end if;

  insert into public.wallets (owner_id)
  values (v_job.assigned_worker_id)
  on conflict (owner_id) do nothing;

  select id into v_worker_wallet_id from public.wallets where owner_id = v_job.assigned_worker_id;

  update public.wallets
  set available_balance = available_balance + v_payout, updated_at = now()
  where id = v_worker_wallet_id;

  insert into public.wallet_transactions (
    wallet_id, owner_id, tx_type, status, amount, fee_amount, note, metadata, applied_at
  ) values (
    v_worker_wallet_id,
    v_job.assigned_worker_id,
    'booking_income',
    'succeeded',
    v_payout,
    0,
    format('Thu nhập casting (80%%) — mã %s', coalesce(v_job.public_code, left(v_job.id::text, 10))),
    jsonb_build_object('job_id', v_job.id, 'public_code', v_job.public_code, 'platform_fee', v_platform_fee),
    now()
  );

  update public.marketplace_job_posts
  set status = 'completed', payment_status = 'released', updated_at = now()
  where id = p_job_id;
end;
$$;

grant execute on function public.app_marketplace_pay_escrow_and_publish(
  uuid, text, text, text, text, text, text, text, text, double precision, double precision, text, text, numeric
) to anon, authenticated;

grant execute on function public.app_marketplace_settle_completed_job(uuid, uuid) to anon, authenticated;
