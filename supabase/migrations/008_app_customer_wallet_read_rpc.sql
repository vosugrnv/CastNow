-- Đọc ví + lịch sử giao dịch cho custom phone auth (client dùng anon key, không có auth.uid()).
-- Chỉ trả dữ liệu theo p_user_id — bảo mật phụ thuộc app chỉ gọi với UID đã đăng nhập (giống app_get_user_profile).

create or replace function public.app_customer_wallet_summary(p_user_id uuid)
returns table (
  available_balance numeric,
  pending_balance numeric,
  currency text
)
language sql
security definer
set search_path = public
as $$
  select
    coalesce(w.available_balance, 0)::numeric(14, 2) as available_balance,
    coalesce(w.pending_balance, 0)::numeric(14, 2) as pending_balance,
    coalesce(nullif(trim(w.currency), ''), 'VND') as currency
  from public.wallets w
  where w.owner_id = p_user_id
  limit 1;
$$;

create or replace function public.app_customer_wallet_transactions(p_user_id uuid, p_limit int default 100)
returns table (
  id uuid,
  tx_type text,
  status text,
  amount numeric,
  fee_amount numeric,
  note text,
  created_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select
    t.id,
    t.tx_type::text,
    t.status::text,
    t.amount,
    t.fee_amount,
    coalesce(t.note, '') as note,
    t.created_at
  from public.wallet_transactions t
  where t.owner_id = p_user_id
  order by t.created_at desc
  limit greatest(1, least(coalesce(p_limit, 100), 200));
$$;

grant execute on function public.app_customer_wallet_summary(uuid) to anon, authenticated;
grant execute on function public.app_customer_wallet_transactions(uuid, int) to anon, authenticated;
