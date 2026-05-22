-- Chào giá: KHÔNG trừ ví, app_fee_paid = 0 (chờ chốt nhận việc).
-- Xác nhận nhận việc (app_marketplace_worker_confirm_selection_fee):
--   Phí cần = floor(quote * 0.2). Đã trả (app_fee_paid) tính cả bản ghi legacy trừ phí lúc chào giá.
--   Chỉ trừ ví phần còn lại: charge = max(0, phí_cần - app_fee_paid).
--   charge = 0: chỉ gán đơn, không đụng ví.
--   charge > 0: đơn casting đầu (chưa có invoice theo worker) — trừ ví cho phép âm;
--              từ đơn 2: ví phải có available_balance >= 300_000 rồi mới trừ charge (sau trừ có thể âm nếu charge lớn).
-- Đồng bộ: src/lib/marketplacePartnerFee.ts

create or replace function public.app_marketplace_upsert_bid_with_fee(
  p_job_id uuid,
  p_worker_id uuid,
  p_worker_name text,
  p_worker_city text,
  p_quote_amount numeric,
  p_intro_message text
)
returns public.marketplace_job_bids
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job public.marketplace_job_posts%rowtype;
  v_existing public.marketplace_job_bids%rowtype;
  v_bid public.marketplace_job_bids%rowtype;
begin
  if p_job_id is null or p_worker_id is null or p_quote_amount is null or p_quote_amount < 1 then
    raise exception 'invalid_input';
  end if;

  select * into v_job from public.marketplace_job_posts where id = p_job_id for update;
  if not found then
    raise exception 'job_not_found';
  end if;
  if v_job.status <> 'open' then
    raise exception 'invalid_job_status';
  end if;

  if floor(p_quote_amount * 0.2) < 1 then
    raise exception 'fee_too_small';
  end if;

  insert into public.wallets (owner_id)
  values (p_worker_id)
  on conflict (owner_id) do nothing;

  select * into v_existing
  from public.marketplace_job_bids
  where job_id = p_job_id and worker_id = p_worker_id;

  if found then
    update public.marketplace_job_bids
    set
      worker_name = trim(coalesce(p_worker_name, '')),
      worker_city = trim(coalesce(p_worker_city, '')),
      quote_amount = p_quote_amount,
      intro_message = coalesce(p_intro_message, ''),
      updated_at = now()
    where id = v_existing.id
    returning * into v_bid;
  else
    insert into public.marketplace_job_bids (
      job_id, worker_id, worker_name, worker_city, quote_amount, intro_message, app_fee_paid
    ) values (
      p_job_id,
      p_worker_id,
      trim(coalesce(p_worker_name, '')),
      trim(coalesce(p_worker_city, '')),
      p_quote_amount,
      coalesce(p_intro_message, ''),
      0
    )
    returning * into v_bid;
  end if;

  return v_bid;
end;
$$;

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
  v_wallet public.wallets%rowtype;
  v_worker_wallet_id uuid;
  v_fee_required numeric(14, 2);
  v_already numeric(14, 2);
  v_charge numeric(14, 2);
  v_paid_cnt integer;
  c_gate constant numeric := 300000;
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

  v_fee_required := floor(v_bid.quote_amount * 0.2);
  if v_fee_required < 1 then
    raise exception 'fee_too_small';
  end if;

  v_already := coalesce(v_bid.app_fee_paid, 0);
  v_charge := greatest(0::numeric, v_fee_required - v_already);

  if v_charge = 0 then
    update public.marketplace_job_bids
    set approved = false, updated_at = now()
    where job_id = p_job_id;

    update public.marketplace_job_bids
    set approved = true, app_fee_paid = v_fee_required, updated_at = now()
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
      job_id, worker_id, customer_name, worker_name, service_title, amount
    ) values (
      p_job_id,
      v_bid.worker_id,
      v_job.customer_name,
      v_bid.worker_name,
      v_job.service_title,
      v_bid.quote_amount
    )
    on conflict (job_id) do nothing;

    return;
  end if;

  select count(*)::integer into v_paid_cnt
  from public.marketplace_job_invoices
  where worker_id = p_worker_id;

  insert into public.wallets (owner_id)
  values (p_worker_id)
  on conflict (owner_id) do nothing;

  select * into v_wallet from public.wallets where owner_id = p_worker_id for update;
  if not found then
    raise exception 'wallet_not_found';
  end if;
  v_worker_wallet_id := v_wallet.id;

  if coalesce(v_paid_cnt, 0) > 0 then
    if coalesce(v_wallet.available_balance, 0) < c_gate then
      raise exception 'insufficient_minimum_wallet';
    end if;
  end if;

  update public.wallets
  set available_balance = available_balance - v_charge, updated_at = now()
  where id = v_worker_wallet_id;

  insert into public.wallet_transactions (
    wallet_id, owner_id, tx_type, status, amount, fee_amount, note, metadata, applied_at
  ) values (
    v_worker_wallet_id,
    p_worker_id,
    'booking_payment',
    'succeeded',
    v_charge,
    0,
    format('Phí nền tảng 20%% casting (nhận việc) — mã %s', coalesce(v_job.public_code, left(v_job.id::text, 10))),
    jsonb_build_object(
      'job_id', v_job.id,
      'public_code', v_job.public_code,
      'fee_rate', 0.2,
      'base_amount', v_bid.quote_amount,
      'charge', v_charge,
      'already_paid', v_already
    ),
    now()
  );

  update public.marketplace_job_bids
  set approved = false, updated_at = now()
  where job_id = p_job_id;

  update public.marketplace_job_bids
  set approved = true, app_fee_paid = v_fee_required, updated_at = now()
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
    job_id, worker_id, customer_name, worker_name, service_title, amount
  ) values (
    p_job_id,
    v_bid.worker_id,
    v_job.customer_name,
    v_bid.worker_name,
    v_job.service_title,
    v_bid.quote_amount
  )
  on conflict (job_id) do nothing;
end;
$$;

grant execute on function public.app_marketplace_upsert_bid_with_fee(
  uuid, uuid, text, text, numeric, text
) to anon, authenticated;

grant execute on function public.app_marketplace_worker_confirm_selection_fee(uuid, uuid) to anon, authenticated;
