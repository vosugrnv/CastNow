-- Ghi chú địa chỉ (tầng, cách vào nhà…) — đồng bộ với app / PostgREST.
alter table public.user_addresses
  add column if not exists note text;

comment on column public.user_addresses.note is 'Optional delivery notes; saved from booking Add Address screen.';
