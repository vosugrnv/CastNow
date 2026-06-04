-- Khách huỷ chốt khi đơn chờ ví/phí: sau 15 phút, chỉ khi đối tác chưa thanh toán đủ phí 20%% (và chưa có hoá đơn đơn).

alter table public.marketplace_job_posts
  add column if not exists partner_fee_waiting_since timestamptz;

comment on column public.marketplace_job_posts.partner_fee_waiting_since is
  'Thời điểm bắt đầu chờ đối tác nạp ví / trả phí sau khi khách chọn — dùng cho huỷ chốt sau 15 phút.';

update public.marketplace_job_posts
set partner_fee_waiting_since = coalesce(partner_fee_waiting_since, updated_at)
where status = 'awaiting_partner_fee'
  and selected_bid_id is not null
  and partner_fee_waiting_since is null;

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
    partner_fee_waiting_since = now(),
    updated_at = now()
  where id = p_job_id;

  update public.marketplace_job_bids
  set approved = false, updated_at = now()
  where job_id = p_job_id;

  perform public.app_marketplace_try_auto_assign_partner_fee(p_job_id);
end;
$$;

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
  v_wallet_id uuid;
  v_refund numeric(14, 2);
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

  v_refund := coalesce(v_bid.app_fee_paid, 0);

  update public.marketplace_job_posts
  set
    status = 'open',
    selected_bid_id = null,
    assigned_worker_id = null,
    assigned_worker_name = null,
    partner_fee_waiting_since = null,
    updated_at = now()
  where id = p_job_id;

  update public.marketplace_job_bids
  set approved = false, updated_at = now()
  where job_id = p_job_id;

  if v_refund > 0 then
    insert into public.wallets (owner_id)
    values (p_worker_id)
    on conflict (owner_id) do nothing;

    select id into v_wallet_id from public.wallets where owner_id = p_worker_id for update;
    if v_wallet_id is null then
      raise exception 'wallet_not_found';
    end if;

    update public.wallets
    set available_balance = available_balance + v_refund, updated_at = now()
    where id = v_wallet_id;

    insert into public.wallet_transactions (
      wallet_id, owner_id, tx_type, status, amount, fee_amount, note, metadata, applied_at
    ) values (
      v_wallet_id,
      p_worker_id,
      'adjustment',
      'succeeded',
      v_refund,
      0,
      format('Hoàn phí chào giá (từ chối nhận việc) — mã %s', coalesce(v_job.public_code, left(v_job.id::text, 10))),
      jsonb_build_object('job_id', v_job.id, 'bid_id', v_bid.id),
      now()
    );

    update public.marketplace_job_bids
    set app_fee_paid = 0, updated_at = now()
    where id = v_bid.id;
  end if;
end;
$$;

create or replace function public.app_marketplace_customer_cancel_partner_selection(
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
  v_worker_id uuid;
  v_wallet_id uuid;
  v_refund numeric(14, 2);
  v_since timestamptz;
  v_fee_required numeric(14, 2);
begin
  if p_job_id is null or p_customer_id is null then
    raise exception 'invalid_input';
  end if;

  select * into v_job
  from public.marketplace_job_posts
  where id = p_job_id and customer_id = p_customer_id
  for update;

  if not found then
    raise exception 'job_not_found';
  end if;

  if v_job.status <> 'awaiting_partner_fee' or v_job.selected_bid_id is null then
    raise exception 'invalid_job_status';
  end if;

  v_since := coalesce(v_job.partner_fee_waiting_since, v_job.updated_at);
  if now() < v_since + interval '15 minutes' then
    raise exception 'cancel_partner_selection_too_soon';
  end if;

  select * into v_bid from public.marketplace_job_bids where id = v_job.selected_bid_id;
  if not found then
    raise exception 'bid_not_found';
  end if;

  -- Đối tác đã thanh toán đủ phí 20%% (legacy trừ lúc chào giá / đã chốt phí) → không cho khách huỷ chốt.
  v_fee_required := floor(greatest(coalesce(v_bid.quote_amount, 0::numeric), 0::numeric) * 0.2);
  if v_fee_required >= 1 and coalesce(v_bid.app_fee_paid, 0) >= v_fee_required then
    raise exception 'partner_fee_already_paid';
  end if;

  if exists (select 1 from public.marketplace_job_invoices where job_id = p_job_id limit 1) then
    raise exception 'partner_fee_already_paid';
  end if;

  v_worker_id := v_bid.worker_id;
  v_refund := coalesce(v_bid.app_fee_paid, 0);

  update public.marketplace_job_posts
  set
    status = 'open',
    selected_bid_id = null,
    assigned_worker_id = null,
    assigned_worker_name = null,
    partner_fee_waiting_since = null,
    updated_at = now()
  where id = p_job_id;

  update public.marketplace_job_bids
  set approved = false, updated_at = now()
  where job_id = p_job_id;

  if v_refund > 0 and v_worker_id is not null then
    insert into public.wallets (owner_id)
    values (v_worker_id)
    on conflict (owner_id) do nothing;

    select id into v_wallet_id from public.wallets where owner_id = v_worker_id for update;
    if v_wallet_id is null then
      raise exception 'wallet_not_found';
    end if;

    update public.wallets
    set available_balance = available_balance + v_refund, updated_at = now()
    where id = v_wallet_id;

    insert into public.wallet_transactions (
      wallet_id, owner_id, tx_type, status, amount, fee_amount, note, metadata, applied_at
    ) values (
      v_wallet_id,
      v_worker_id,
      'adjustment',
      'succeeded',
      v_refund,
      0,
      format('Hoàn phí chào giá (khách huỷ chốt) — mã %s', coalesce(v_job.public_code, left(v_job.id::text, 10))),
      jsonb_build_object('job_id', v_job.id, 'bid_id', v_bid.id),
      now()
    );

    update public.marketplace_job_bids
    set app_fee_paid = 0, updated_at = now()
    where id = v_bid.id;
  end if;
end;
$$;

grant execute on function public.app_marketplace_customer_cancel_partner_selection(uuid, uuid) to anon, authenticated;
