-- Bucket ảnh đại diện (CDN public URL). Auth app hiện dùng custom phone auth (JWT Supabase thường null),
-- nên ghi vào đây chỉ được với anon + đường dẫn do app ép theo `{user_uuid}/avatar.*`.
-- Giai đoạn sau: đóng bucket + Edge Function có ký UID / chuyển sang Supabase Auth.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']::text[]
)
on conflict (id)
do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists avatars_public_read on storage.objects;
drop policy if exists avatars_insert_app on storage.objects;
drop policy if exists avatars_update_app on storage.objects;
drop policy if exists avatars_delete_app on storage.objects;

create policy avatars_public_read
  on storage.objects for select
  to public
  using (bucket_id = 'avatars');

create policy avatars_insert_app
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'avatars');

create policy avatars_update_app
  on storage.objects for update
  to anon, authenticated
  using (bucket_id = 'avatars')
  with check (bucket_id = 'avatars');

create policy avatars_delete_app
  on storage.objects for delete
  to anon, authenticated
  using (bucket_id = 'avatars');
