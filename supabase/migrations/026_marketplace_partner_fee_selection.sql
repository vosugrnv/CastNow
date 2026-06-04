-- Đăng tin casting không tạm giữ ví khách; khi khách chọn đối tác → chờ đối tác trả phí 20% từ ví CastNow (tối thiểu 200.000đ trong ví).
-- Hoàn thành đơn: không cộng ví đối tác (thù lao nhận trực tiếp từ khách); với tin cũ escrow_held vẫn quyết toán 80/20 như cũ.

do $$
begin
  alter type public.marketplace_job_status add value 'awaiting_partner_fee';
exception
  when duplicate_object then null;
end $$;

alter table public.marketplace_job_posts
  drop constraint if exists marketplace_job_posts_payment_status_chk;

alter table public.marketplace_job_posts
  add constraint marketplace_job_posts_payment_status_chk
  check (
    payment_status in (
      'pending_payment',
      'escrow_held',
      'released',
      'none',
      'partner_fee_paid'
    )
  );

comment on column public.marketplace_job_posts.payment_status is
  'pending_payment | escrow_held (legacy: khách tạm giữ) | released | none (không escrow) | partner_fee_paid (đã trừ 20%% phí từ ví đối tác).';

-- Đăng tin không trừ ví khách
create or replace function public.app_marketplace_publish_job_free(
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
  v_job public.marketplace_job_posts%rowtype;
  v_code char(10);
  v_budget numeric(14, 2);
begin
  if p_customer_id is null or p_budget_total is null or p_budget_total < 50000 then
    raise exception 'invalid_input';
  end if;

  v_budget := round(p_budget_total::numeric, 0);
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
    'none'
  )
  returning * into v_job;

  return v_job;
end;
$$;

-- Khách chọn báo giá → chờ đối tác trả phí
create or replace function public.app_marketplace_customer_select_bid(
  p_job_id uuid,
  p_customer_id uuid,
  p_bid_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job public.marketplace_job_posts%rowtype;
  v_bid public.marketplace_job_bids%rowtype;
begin
  if p_job_id is null or p_customer_id is null or p_bid_id is null then
    raise exception 'invalid_input';
  end if;

  select * into v_job
  from public.marketplace_job_posts
  where id = p_job_id and customer_id = p_customer_id
  for update;

  if not found then
    raise exception 'job_not_found';
  end if;

  if v_job.status <> 'open' then
    raise exception 'invalid_job_status';
  end if;

  select * into v_bid
  from public.marketplace_job_bids
  where id = p_bid_id and job_id = p_job_id;

  if not found then
    raise exception 'bid_not_found';
  end if;

  update public.marketplace_job_posts
  set
    status = 'awaiting_partner_fee',
    selected_bid_id = p_bid_id,
    assigned_worker_id = null,
    assigned_worker_name = null,
    updated_at = now()
  where id = p_job_id;

  update public.marketplace_job_bids
  set approved = false, updated_at = now()
  where job_id = p_job_id;
end;
$$;

-- Đối tác từ chối → mở lại tin
create or replace function public.app_marketplace_worker_decline_selection(
  p_job_id uuid,
  p_worker_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job public.marketplace_job_posts%rowtype;
  v_bid public.marketplace_job_bids%rowtype;
begin
  select * into v_job
  from public.marketplace_job_posts
  where id = p_job_id
  for update;

  if not found then
    raise exception 'job_not_found';
  end if;

  if v_job.status <> 'awaiting_partner_fee' or v_job.selected_bid_id is null then
    raise exception 'invalid_job_status';
  end if;

  select * into v_bid from public.marketplace_job_bids where id = v_job.selected_bid_id;
  if not found or v_bid.worker_id <> p_worker_id then
    raise exception 'not_selected_worker';
  end if;

  update public.marketplace_job_posts
  set
    status = 'open',
    selected_bid_id = null,
    assigned_worker_id = null,
    assigned_worker_name = null,
    updated_at = now()
  where id = p_job_id;

  update public.marketplace_job_bids
  set approved = false, updated_at = now()
  where job_id = p_job_id;
end;
$$;

-- Đối tác xác nhận: ví ≥ 200k và ≥ phí 20%% → trừ phí, chốt đơn
create or replace function public.app_marketplace_worker_confirm_selection_fee(
  p_job_id uuid,
  p_worker_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job public.marketplace_job_posts%rowtype;
  v_bid public.marketplace_job_bids%rowtype;
  v_base numeric(14, 2);
  v_fee numeric(14, 2);
  v_wallet public.wallets%rowtype;
  v_worker_wallet_id uuid;
  c_min_balance constant numeric := 200000;
begin
  select * into v_job
  from public.marketplace_job_posts
  where id = p_job_id
  for update;

  if not found then
    raise exception 'job_not_found';
  end if;

  if v_job.status <> 'awaiting_partner_fee' or v_job.selected_bid_id is null then
    raise exception 'invalid_job_status';
  end if;

  select * into v_bid from public.marketplace_job_bids where id = v_job.selected_bid_id;
  if not found or v_bid.worker_id <> p_worker_id then
    raise exception 'not_selected_worker';
  end if;

  v_base := least(v_bid.quote_amount, coalesce(v_job.budget_total, v_bid.quote_amount));
  v_fee := floor(v_base * 0.2);

  if v_fee < 1 then
    raise exception 'fee_too_small';
  end if;

  insert into public.wallets (owner_id)
  values (p_worker_id)
  on conflict (owner_id) do nothing;

  select * into v_wallet from public.wallets where owner_id = p_worker_id for update;
  v_worker_wallet_id := v_wallet.id;

  if coalesce(v_wallet.available_balance, 0) < c_min_balance then
    raise exception 'insufficient_minimum_wallet';
  end if;

  if coalesce(v_wallet.available_balance, 0) < v_fee then
    raise exception 'insufficient_partner_fee';
  end if;

  update public.wallets
  set available_balance = available_balance - v_fee, updated_at = now()
  where id = v_worker_wallet_id;

  insert into public.wallet_transactions (
    wallet_id,
    owner_id,
    tx_type,
    status,
    amount,
    fee_amount,
    note,
    metadata,
    applied_at
  ) values (
    v_worker_wallet_id,
    p_worker_id,
    'booking_payment',
    'succeeded',
    v_fee,
    0,
    format('Phí nền tảng 20%% casting — mã %s', coalesce(v_job.public_code, left(v_job.id::text, 10))),
    jsonb_build_object(
      'job_id', v_job.id,
      'public_code', v_job.public_code,
      'fee_rate', 0.2,
      'base_amount', v_base
    ),
    now()
  );

  update public.marketplace_job_bids
  set approved = false, updated_at = now()
  where job_id = p_job_id;

  update public.marketplace_job_bids
  set approved = true, updated_at = now()
  where id = v_job.selected_bid_id;

  update public.marketplace_job_posts
  set
    status = 'assigned',
    assigned_worker_id = v_bid.worker_id,
    assigned_worker_name = v_bid.worker_name,
    payment_status = 'partner_fee_paid',
    updated_at = now()
  where id = p_job_id;

  insert into public.marketplace_job_invoices (
    job_id,
    worker_id,
    customer_name,
    worker_name,
    service_title,
    amount
  ) values (
    p_job_id,
    v_bid.worker_id,
    v_job.customer_name,
    v_bid.worker_name,
    v_job.service_title,
    v_bid.quote_amount
  );
end;
$$;

-- Hoàn thành: legacy escrow → cộng 80%% ví đối tác; tin mới → chỉ đóng đơn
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
  if v_job.selected_bid_id is null or v_job.assigned_worker_id is null then
    raise exception 'no_assigned_worker';
  end if;

  select * into v_bid from public.marketplace_job_bids where id = v_job.selected_bid_id;
  if not found then
    raise exception 'bid_not_found';
  end if;

  if v_job.payment_status = 'escrow_held' then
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
  elsif v_job.payment_status in ('none', 'partner_fee_paid') then
    update public.marketplace_job_posts
    set status = 'completed', payment_status = 'released', updated_at = now()
    where id = p_job_id;
  else
    raise exception 'invalid_payment_status';
  end if;
end;
$$;

grant execute on function public.app_marketplace_publish_job_free(
  uuid, text, text, text, text, text, text, text, text, double precision, double precision, text, text, numeric
) to anon, authenticated;

grant execute on function public.app_marketplace_customer_select_bid(uuid, uuid, uuid) to anon, authenticated;
grant execute on function public.app_marketplace_worker_decline_selection(uuid, uuid) to anon, authenticated;
grant execute on function public.app_marketplace_worker_confirm_selection_fee(uuid, uuid) to anon, authenticated;
