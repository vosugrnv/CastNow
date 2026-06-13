-- Khi duyệt đơn partner trực tiếp trên Table Editor (status = approved) hoặc đặt profiles.role = worker,
-- tự đồng bộ giống app_review_partner_application: cập nhật profiles + đảm bảo có dòng worker_profiles.
-- Tránh trường hợp "project cũ chỉ cần sửa trạng thái" vì DB cũ đã có worker_profiles / đã từng chạy RPC.

create or replace function public.trg_partner_applications_approved_ensure_worker()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if new.status is distinct from 'approved'::public.partner_application_status then
    return new;
  end if;

  if tg_op = 'UPDATE' and old.status is not distinct from new.status then
    return new;
  end if;

  update public.profiles p
  set
    role = case
      when p.role = 'admin'::public.app_role then p.role
      else 'worker'::public.app_role
    end,
    partner_role_approved_at = coalesce(p.partner_role_approved_at, now()),
    updated_at = now()
  where p.id = new.user_id;

  insert into public.worker_profiles (user_id)
  values (new.user_id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists trg_partner_applications_approved_ensure_worker on public.partner_applications;
create trigger trg_partner_applications_approved_ensure_worker
after insert or update of status on public.partner_applications
for each row
execute function public.trg_partner_applications_approved_ensure_worker();

create or replace function public.trg_profiles_role_worker_ensure_row()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if new.role is distinct from 'worker'::public.app_role then
    return new;
  end if;

  if tg_op = 'UPDATE' and old.role is not distinct from new.role then
    return new;
  end if;

  insert into public.worker_profiles (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists trg_profiles_role_worker_ensure_row on public.profiles;
create trigger trg_profiles_role_worker_ensure_row
after insert or update of role on public.profiles
for each row
execute function public.trg_profiles_role_worker_ensure_row();

-- Backfill một lần: đơn approved đã có trước khi chạy migration nhưng thiếu worker_profiles / role chưa worker
insert into public.worker_profiles (user_id)
select distinct pa.user_id
from public.partner_applications pa
where pa.status = 'approved'::public.partner_application_status
  and not exists (select 1 from public.worker_profiles w where w.user_id = pa.user_id)
on conflict (user_id) do nothing;

update public.profiles p
set
  role = case
    when p.role = 'admin'::public.app_role then p.role
    else 'worker'::public.app_role
  end,
  partner_role_approved_at = coalesce(p.partner_role_approved_at, now()),
  updated_at = now()
where p.role is distinct from 'admin'::public.app_role
  and exists (
    select 1
    from public.partner_applications a
    where a.user_id = p.id
      and a.status = 'approved'::public.partner_application_status
  );

notify pgrst, 'reload schema';
