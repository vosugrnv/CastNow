-- 1) Legacy confirm (app_fee_paid chưa đủ 20%% quote): đồng bộ với luồng chào giá —
--    trước khi trừ phí, ví phải đủ (phí 20%% + dự trữ 200.000đ sau khi trừ vẫn ≥ 200k),
--    tức available_balance >= floor(quote*0.2) + 200_000.
-- 2) RLS marketplace_job_bids: chỉ đọc qua PostgREST; ghi qua RPC security definer (không bypass phí).

drop policy if exists "marketplace_job_bids_rw_open" on public.marketplace_job_bids;

create policy "marketplace_job_bids_select_open"
on public.marketplace_job_bids for select
to anon, authenticated
using (true);

comment on policy "marketplace_job_bids_select_open" on public.marketplace_job_bids is
  'Chỉ SELECT từ client; INSERT/UPDATE/DELETE bid qua app_marketplace_upsert_bid_with_fee / RPC khác.';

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
  v_base numeric(14, 2);
  v_fee numeric(14, 2);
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

  v_fee_required := floor(v_bid.quote_amount * 0.2);
  if v_fee_required < 1 then
    raise exception 'fee_too_small';
  end if;

  if coalesce(v_bid.app_fee_paid, 0) >= v_fee_required then
    insert into public.wallets (owner_id)
    values (p_worker_id)
    on conflict (owner_id) do nothing;

    select * into v_wallet from public.wallets where owner_id = p_worker_id for update;
    v_worker_wallet_id := v_wallet.id;

    if coalesce(v_wallet.available_balance, 0) < c_min_balance then
      raise exception 'insufficient_minimum_wallet';
    end if;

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

  -- Legacy: chưa trả đủ phí lúc chào giá — trừ phí 20%%; ví phải đủ phí + dự trữ 200k (giống upsert bid).
  v_base := v_bid.quote_amount;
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

  if coalesce(v_wallet.available_balance, 0) < (v_fee + c_min_balance) then
    raise exception 'insufficient_partner_fee';
  end if;

  update public.wallets
  set available_balance = available_balance - v_fee, updated_at = now()
  where id = v_worker_wallet_id;

  insert into public.wallet_transactions (
    wallet_id, owner_id, tx_type, status, amount, fee_amount, note, metadata, applied_at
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
  set approved = true, app_fee_paid = v_fee, updated_at = now()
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
