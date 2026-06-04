-- Lưu Expo push token cho custom phone auth: client dùng anon key, không có auth.uid() — direct UPDATE profiles bị RLS chặn.
-- Cùng mô hình tin cậy user_id như app_update_customer_profile (security definer).

create or replace function public.app_set_push_token(
  p_user_id uuid,
  p_token text
)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_t text := trim(coalesce(p_token, ''));
begin
  if p_user_id is null then
    return;
  end if;

  if length(v_t) > 4096 then
    raise exception 'push_token_too_long';
  end if;

  update public.profiles
  set
    push_token = nullif(v_t, ''),
    updated_at = now()
  where id = p_user_id;
end;
$$;

comment on function public.app_set_push_token(uuid, text) is 'App CastNow (anon): ghi ExponentPushToken vào profiles.push_token.';

grant execute on function public.app_set_push_token(uuid, text) to anon, authenticated;
