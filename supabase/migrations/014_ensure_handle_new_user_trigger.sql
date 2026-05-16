-- Đảm bảo sau khi đăng ký qua Supabase Auth (email nội bộ), user có profiles + wallets + customer_profiles.
-- Cần cho đường fallback app khi RPC app_sign_up_phone chưa có trên project.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.phone, new.raw_user_meta_data ->> 'phone'),
    coalesce((new.raw_user_meta_data ->> 'role')::public.app_role, 'customer')
  )
  on conflict (id) do nothing;

  insert into public.wallets (owner_id)
  values (new.id)
  on conflict (owner_id) do nothing;

  insert into public.customer_profiles (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
exception
  when others then
    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();
