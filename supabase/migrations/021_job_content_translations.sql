-- Bản dịch tiếng Anh cho nội dung tin casting (hiển thị khi app chọn English).

alter table public.marketplace_job_posts
  add column if not exists service_title_en text,
  add column if not exists address_label_en text,
  add column if not exists address_detail_en text,
  add column if not exists note_en text;

comment on column public.marketplace_job_posts.service_title_en is 'English display title; filled at publish or via translate-content.';
comment on column public.marketplace_job_posts.address_label_en is 'English address label.';
comment on column public.marketplace_job_posts.address_detail_en is 'English street address.';
comment on column public.marketplace_job_posts.note_en is 'English extra requirements / note.';

create or replace function public.app_update_job_translations(
  p_job_id uuid,
  p_service_title_en text default null,
  p_address_label_en text default null,
  p_address_detail_en text default null,
  p_note_en text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.marketplace_job_posts
  set
    service_title_en = coalesce(nullif(trim(p_service_title_en), ''), service_title_en),
    address_label_en = coalesce(nullif(trim(p_address_label_en), ''), address_label_en),
    address_detail_en = coalesce(nullif(trim(p_address_detail_en), ''), address_detail_en),
    note_en = coalesce(nullif(trim(p_note_en), ''), note_en),
    updated_at = now()
  where id = p_job_id;
end;
$$;

grant execute on function public.app_update_job_translations(uuid, text, text, text, text) to authenticated;
grant execute on function public.app_update_job_translations(uuid, text, text, text, text) to service_role;
