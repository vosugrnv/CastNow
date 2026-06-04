-- Ghi chú giao dịch ví nạp PayOS: hiển thị mã đơn (cùng logic với nội dung thanh toán CastNow <orderCode>).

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
  v_code text;
  v_note text;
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

  v_code := nullif(trim(replace(trim(p_external_ref), 'payos:', '')), '');
  v_note := case
    when v_code is not null then 'Nạp tiền qua PayOS · Mã ' || v_code
    else 'Nạp tiền qua PayOS'
  end;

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
    v_note,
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
