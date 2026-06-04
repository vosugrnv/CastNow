-- Bật Postgres Changes (Realtime) cho bảng marketplace để client nhận INSERT/UPDATE qua WebSocket.
-- Không có bước này, subscribe .on('postgres_changes', ...) vẫn join channel nhưng không nhận payload.

do $$
declare
  t text;
begin
  foreach t in array array[
    'marketplace_job_posts',
    'marketplace_job_bids',
    'marketplace_job_messages',
    'marketplace_job_invoices'
  ]
  loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
