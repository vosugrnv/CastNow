-- Phí 20% trên số tiền chào giá: trừ khi đối tác gửi/cập nhật chào giá.
-- Điều kiện: số dư ví trước khi trừ thêm phần chênh phải đủ để sau thao tác còn ≥ 200.000đ.
-- Chào giá cũ (app_fee_paid = 0): khi được chọn, app_marketplace_worker_confirm_selection_fee vẫn trừ phí như trước.

alter table public.marketplace_job_bids
  add column if not exists app_fee_paid numeric(14, 2) not null default 0;

comment on column public.marketplace_job_bids.app_fee_paid is
  'Phí nền tảng đã trừ tại thời điểm gửi/cập nhật chào giá (20%% trên quote_amount).';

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
  v_wallet public.wallets%rowtype;
  v_wallet_id uuid;
  v_fee numeric(14, 2);
  v_old_fee numeric(14, 2);
  v_delta numeric(14, 2);
  c_min constant numeric := 200000;
  v_existing public.marketplace_job_bids%rowtype;
  v_bid public.marketplace_job_bids%rowtype;
  v_bal numeric(14, 2);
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

  v_fee := floor(p_quote_amount * 0.2);
  if v_fee < 1 then
    raise exception 'fee_too_small';
  end if;

  insert into public.wallets (owner_id)
  values (p_worker_id)
  on conflict (owner_id) do nothing;

  select * into v_wallet from public.wallets where owner_id = p_worker_id for update;
  if not found then
    raise exception 'wallet_not_found';
  end if;
  v_wallet_id := v_wallet.id;
  v_bal := coalesce(v_wallet.available_balance, 0);

  select * into v_existing
  from public.marketplace_job_bids
  where job_id = p_job_id and worker_id = p_worker_id;

  if found then
    v_old_fee := coalesce(v_existing.app_fee_paid, 0);
    v_delta := v_fee - v_old_fee;

    if v_delta > 0 then
      if v_bal < (c_min + v_delta) then
        raise exception 'insufficient_bid_wallet';
      end if;
      update public.wallets
      set available_balance = available_balance - v_delta, updated_at = now()
      where id = v_wallet_id;

      insert into public.wallet_transactions (
        wallet_id, owner_id, tx_type, status, amount, fee_amount, note, metadata, applied_at
      ) values (
        v_wallet_id,
        p_worker_id,
        'booking_payment',
        'succeeded',
        v_delta,
        0,
        format('Phí chào giá casting (bổ sung) — mã %s', coalesce(v_job.public_code, left(v_job.id::text, 10))),
        jsonb_build_object('job_id', v_job.id, 'public_code', v_job.public_code, 'fee_rate', 0.2, 'delta', v_delta),
        now()
      );
    elsif v_delta < 0 then
      update public.wallets
      set available_balance = available_balance + (-v_delta), updated_at = now()
      where id = v_wallet_id;

      insert into public.wallet_transactions (
        wallet_id, owner_id, tx_type, status, amount, fee_amount, note, metadata, applied_at
      ) values (
        v_wallet_id,
        p_worker_id,
        'adjustment',
        'succeeded',
        -v_delta,
        0,
        format('Hoàn phí chào giá (giảm báo giá) — mã %s', coalesce(v_job.public_code, left(v_job.id::text, 10))),
        jsonb_build_object('job_id', v_job.id, 'public_code', v_job.public_code, 'refund', -v_delta),
        now()
      );
    end if;

    update public.marketplace_job_bids
    set
      worker_name = trim(coalesce(p_worker_name, '')),
      worker_city = trim(coalesce(p_worker_city, '')),
      quote_amount = p_quote_amount,
      intro_message = coalesce(p_intro_message, ''),
      app_fee_paid = v_fee,
      updated_at = now()
    where id = v_existing.id
    returning * into v_bid;
  else
    if v_bal < (c_min + v_fee) then
      raise exception 'insufficient_bid_wallet';
    end if;

    update public.wallets
    set available_balance = available_balance - v_fee, updated_at = now()
    where id = v_wallet_id;

    insert into public.wallet_transactions (
      wallet_id, owner_id, tx_type, status, amount, fee_amount, note, metadata, applied_at
    ) values (
      v_wallet_id,
      p_worker_id,
      'booking_payment',
      'succeeded',
      v_fee,
      0,
      format('Phí chào giá casting — mã %s', coalesce(v_job.public_code, left(v_job.id::text, 10))),
      jsonb_build_object('job_id', v_job.id, 'public_code', v_job.public_code, 'fee_rate', 0.2, 'quote', p_quote_amount),
      now()
    );

    insert into public.marketplace_job_bids (
      job_id, worker_id, worker_name, worker_city, quote_amount, intro_message, app_fee_paid
    ) values (
      p_job_id,
      p_worker_id,
      trim(coalesce(p_worker_name, '')),
      trim(coalesce(p_worker_city, '')),
      p_quote_amount,
      coalesce(p_intro_message, ''),
      v_fee
    )
    returning * into v_bid;
  end if;

  return v_bid;
end;
$$;

-- Đối tác từ chối sau khi được chọn: hoàn phí chào giá đã trừ (nếu có).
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

-- Đã trả phí lúc chào giá → chỉ chốt đơn, không trừ ví lần hai.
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

  -- Legacy: chưa trả phí lúc chào giá — trừ ví như cũ (20%% trên quote).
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

  if coalesce(v_wallet.available_balance, 0) < v_fee then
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

grant execute on function public.app_marketplace_upsert_bid_with_fee(
  uuid, uuid, text, text, numeric, text
) to anon, authenticated;
