-- Số tiền tối thiểu 50.000 VNĐ: phiên nạp PayOS + đăng tin marketplace (đồng bộ app).

alter table public.payos_topup_sessions
  drop constraint if exists payos_topup_sessions_amount_check;

alter table public.payos_topup_sessions
  add constraint payos_topup_sessions_amount_check check (amount >= 50000);

create or replace function public.app_payos_register_session(p_user_id uuid, p_order_code bigint, p_amount numeric)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_user_id is null or p_order_code is null or coalesce(p_amount, 0) < 50000 then
    raise exception 'invalid_payos_session';
  end if;

  insert into public.payos_topup_sessions (order_code, user_id, amount)
  values (p_order_code, p_user_id, p_amount)
  on conflict (order_code) do nothing;
end;
$$;

grant execute on function public.app_payos_register_session(uuid, bigint, numeric) to anon, authenticated;
