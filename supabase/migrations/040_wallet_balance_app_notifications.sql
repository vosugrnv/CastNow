-- Thông báo mỗi khi số dư ví (available_balance) thay đổi: INSERT app_notifications (push webhook + in-app).
-- Đồng thời thêm bảng vào publication supabase_realtime để client filter target_user_id nhận INSERT (badge + làm mới feed).

create or replace function public.trg_wallet_notify_balance_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_delta numeric(14, 2);
  v_delta_int bigint;
  v_bal_int bigint;
  v_fmt_delta text;
  v_fmt_bal text;
  v_title text;
  v_body text;
begin
  if tg_op <> 'UPDATE' then
    return new;
  end if;

  if new.available_balance is not distinct from old.available_balance then
    return new;
  end if;

  v_delta := new.available_balance - old.available_balance;
  if v_delta = 0 then
    return new;
  end if;

  v_delta_int := round(abs(v_delta))::bigint;
  v_bal_int := round(new.available_balance)::bigint;

  v_fmt_delta := replace(trim(to_char(v_delta_int::numeric, 'FM999,999,999,999')), ',', '.');
  v_fmt_bal := replace(trim(to_char(v_bal_int::numeric, 'FM999,999,999,999')), ',', '.');

  if v_delta > 0 then
    v_title := 'Ví CastNow: cộng tiền';
    v_body := format('+%s đ. Số dư còn: %s đ.', v_fmt_delta, v_fmt_bal);
  else
    v_title := 'Ví CastNow: trừ tiền';
    v_body := format('-%s đ. Số dư còn: %s đ.', v_fmt_delta, v_fmt_bal);
  end if;

  insert into public.app_notifications (
    target_user_id,
    event_type,
    title,
    body,
    payload
  )
  values (
    new.owner_id,
    'wallet_balance',
    v_title,
    v_body,
    jsonb_build_object(
      'event_type', 'wallet_balance',
      'deltaVnd', round(v_delta)::bigint,
      'balanceAfterVnd', v_bal_int,
      'direction', case when v_delta > 0 then 'credit' else 'debit' end
    )
  );

  return new;
end;
$$;

drop trigger if exists trg_wallets_notify_balance_change on public.wallets;
create trigger trg_wallets_notify_balance_change
after update of available_balance on public.wallets
for each row
when (old.available_balance is distinct from new.available_balance)
execute function public.trg_wallet_notify_balance_change();

comment on function public.trg_wallet_notify_balance_change() is
  'Sau khi available_balance đổi: ghi app_notifications (push + danh sách thông báo).';

-- Realtime: INSERT app_notifications (filter client target_user_id=eq.<uid>)
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'app_notifications'
  ) then
    alter publication supabase_realtime add table public.app_notifications;
  end if;
end $$;
