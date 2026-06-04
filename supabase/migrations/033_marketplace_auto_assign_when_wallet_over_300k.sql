-- Sau khi khách chọn đối tác: nếu có thể trừ phí ngay thì gán đơn luôn (không cần bước «Xác nhận nhận việc»).
-- Đơn casting đầu (chưa có marketplace_job_invoices theo worker): luôn tự trừ phí (số dư có thể âm).
-- Từ đơn thứ hai: chỉ tự trừ khi available_balance >= 300.000đ; nếu không đủ thì giữ awaiting_partner_fee — đối tác nạp rồi gọi app_marketplace_worker_confirm_selection_fee như cũ.
-- (Đồng bộ với migration 032: cùng ngưỡng >= 300k.)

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
  v_bal numeric(14, 2);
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
  v_bal := coalesce(v_wallet.available_balance, 0);

  if coalesce(v_paid_cnt, 0) > 0 then
    if v_bal < c_gate then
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

create or replace function public.app_marketplace_try_auto_assign_partner_fee(p_job_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job public.marketplace_job_posts%rowtype;
  v_bid public.marketplace_job_bids%rowtype;
  v_worker_id uuid;
  v_fee_required numeric(14, 2);
  v_already numeric(14, 2);
  v_charge numeric(14, 2);
  v_paid_cnt integer;
  c_gate constant numeric := 300000;
  v_wallet public.wallets%rowtype;
  v_worker_wallet_id uuid;
  v_bal numeric(14, 2);
begin
  select * into v_job from public.marketplace_job_posts where id = p_job_id for update;
  if not found or v_job.status <> 'awaiting_partner_fee' or v_job.selected_bid_id is null then
    return false;
  end if;

  select * into v_bid from public.marketplace_job_bids where id = v_job.selected_bid_id;
  if not found then
    return false;
  end if;

  v_worker_id := v_bid.worker_id;
  v_fee_required := floor(v_bid.quote_amount * 0.2);
  if v_fee_required < 1 then
    return false;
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

    return true;
  end if;

  select count(*)::integer into v_paid_cnt
  from public.marketplace_job_invoices
  where worker_id = v_worker_id;

  insert into public.wallets (owner_id)
  values (v_worker_id)
  on conflict (owner_id) do nothing;

  select * into v_wallet from public.wallets where owner_id = v_worker_id for update;
  if not found then
    return false;
  end if;
  v_worker_wallet_id := v_wallet.id;
  v_bal := coalesce(v_wallet.available_balance, 0);

  if coalesce(v_paid_cnt, 0) > 0 then
    if v_bal < c_gate then
      return false;
    end if;
  end if;

  update public.wallets
  set available_balance = available_balance - v_charge, updated_at = now()
  where id = v_worker_wallet_id;

  insert into public.wallet_transactions (
    wallet_id, owner_id, tx_type, status, amount, fee_amount, note, metadata, applied_at
  ) values (
    v_worker_wallet_id,
    v_worker_id,
    'booking_payment',
    'succeeded',
    v_charge,
    0,
    format('Phí nền tảng 20%% casting (tự động khi khách chọn) — mã %s', coalesce(v_job.public_code, left(v_job.id::text, 10))),
    jsonb_build_object(
      'job_id', v_job.id,
      'public_code', v_job.public_code,
      'fee_rate', 0.2,
      'base_amount', v_bid.quote_amount,
      'charge', v_charge,
      'already_paid', v_already,
      'auto_assign', true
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

  return true;
end;
$$;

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

  perform public.app_marketplace_try_auto_assign_partner_fee(p_job_id);
end;
$$;

grant execute on function public.app_marketplace_try_auto_assign_partner_fee(uuid) to anon, authenticated;
grant execute on function public.app_marketplace_worker_confirm_selection_fee(uuid, uuid) to anon, authenticated;
