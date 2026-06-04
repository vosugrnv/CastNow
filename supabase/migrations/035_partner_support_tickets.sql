-- Phiếu hỗ trợ Partner (mô tả vấn đề) — app gọi RPC với anon key + custom phone auth.

create table if not exists public.partner_support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  app_locale text,
  status text not null default 'open',
  created_at timestamptz not null default now(),
  constraint partner_support_tickets_body_len check (char_length(body) >= 10 and char_length(body) <= 8000),
  constraint partner_support_tickets_status_chk check (status in ('open', 'closed'))
);

create index if not exists idx_partner_support_tickets_user_created
  on public.partner_support_tickets (user_id, created_at desc);

comment on table public.partner_support_tickets is 'Yêu cầu hỗ trợ gửi từ app Partner; xem / xử lý trong Supabase Dashboard.';

alter table public.partner_support_tickets enable row level security;

revoke all on table public.partner_support_tickets from anon, authenticated;
grant select, insert, update, delete on table public.partner_support_tickets to service_role;

create or replace function public.app_create_partner_support_ticket(
  p_user_id uuid,
  p_body text,
  p_locale text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_trim text;
  v_id uuid;
begin
  if p_user_id is null then
    raise exception 'invalid_user';
  end if;

  if not exists (select 1 from public.profiles p where p.id = p_user_id) then
    raise exception 'user_not_found';
  end if;

  v_trim := trim(coalesce(p_body, ''));
  if char_length(v_trim) < 10 then
    raise exception 'body_too_short';
  end if;
  if char_length(v_trim) > 8000 then
    raise exception 'body_too_long';
  end if;

  insert into public.partner_support_tickets (user_id, body, app_locale)
  values (
    p_user_id,
    v_trim,
    nullif(left(trim(coalesce(p_locale, '')), 16), '')
  )
  returning id into v_id;

  return v_id;
end;
$$;

grant execute on function public.app_create_partner_support_ticket(uuid, text, text) to anon, authenticated;
