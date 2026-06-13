-- Fan-out thông báo «tin casting mới» từ server (SECURITY DEFINER).
-- Lý do: app khách dùng custom phone auth → PostgREST role thường là `anon`, không SELECT được
-- `worker_profiles` / `profiles` (policy chỉ `authenticated`). notifyNewJobForCity từ client
-- trước đây thất bại → chỉ insert app_notifications theo city (không có target_user_id) →
-- webhook expo-push-notify bỏ qua → không có push lên máy đối tác.
--
-- Sau migration này: INSERT marketplace_job_posts → trigger ghi app_notifications có target_user_id
-- (theo khu vực) → Database Webhook gọi Edge expo-push-notify → Expo Push.
--
-- Cần: extension unaccent (có sẵn trên Supabase). Webhook INSERT app_notifications đã cấu hình + NOTIFY_PUSH_WEBHOOK_SECRET.

create extension if not exists unaccent;

-- Fold chữ để so khớp thành phố (tương tự foldVnCityLabel ở app).
create or replace function public.fn_castnow_fold_city(t text)
returns text
language sql
immutable
as $$
  select regexp_replace(
    lower(trim(both ' ' from unaccent(coalesce(t, '')))),
    '[^a-z0-9]+',
    '',
    'g'
  );
$$;

create or replace function public.fn_castnow_vn_metro_key(p_city text)
returns text
language plpgsql
immutable
as $$
declare
  f text := public.fn_castnow_fold_city(p_city);
begin
  if f is null or length(f) = 0 then
    return null;
  end if;
  if position('danang' in f) > 0 then
    return 'danang';
  end if;
  if position('hanoi' in f) > 0 then
    return 'hanoi';
  end if;
  if position('hochiminh' in f) > 0
     or position('thanhphohochiminh' in f) > 0
     or position('tphcm' in f) > 0
     or position('tpchcm' in f) > 0
     or position('saigon' in f) > 0
     or f = 'hcm' then
    return 'hcm';
  end if;
  return null;
end;
$$;

create or replace function public.fn_castnow_vn_cities_equivalent(a text, b text)
returns boolean
language plpgsql
immutable
as $$
declare
  ka text := public.fn_castnow_vn_metro_key(a);
  kb text := public.fn_castnow_vn_metro_key(b);
  fa text := public.fn_castnow_fold_city(a);
  fb text := public.fn_castnow_fold_city(b);
begin
  if ka is not null and kb is not null and ka = kb then
    return true;
  end if;
  if length(fa) > 0 and fa = fb then
    return true;
  end if;
  return false;
end;
$$;

/** Có ít nhất một mảng phường/xã không rỗng trong partner_casting_area. */
create or replace function public.fn_castnow_has_ward_selections(prefs jsonb)
returns boolean
language plpgsql
immutable
as $$
declare
  kv record;
  arr jsonb;
begin
  if prefs is null or (prefs -> 'wardsByProvince') is null then
    return false;
  end if;
  for kv in select * from jsonb_each(prefs -> 'wardsByProvince')
  loop
    arr := kv.value;
    if jsonb_typeof(arr) = 'array' and jsonb_array_length(arr) > 0 then
      return true;
    end if;
  end loop;
  return false;
end;
$$;

/** Khớp khu vực: ưu tiên partner_casting_area (phường) nếu có; không thì service_areas[]. */
create or replace function public.fn_castnow_worker_region_matches_job(
  p_job_city text,
  p_job_detail text,
  p_job_label text,
  p_service_areas text[],
  p_partner_area jsonb
)
returns boolean
language plpgsql
immutable
as $$
declare
  v_hay text;
  v_auto boolean;
  v_same_metro boolean := false;
  v_ward_hit boolean := false;
  kv record;
  wn text;
  v_prov_name text;
begin
  if p_partner_area is not null
     and (p_partner_area ->> 'version') = '1'
     and public.fn_castnow_has_ward_selections(p_partner_area) then
    v_hay := coalesce(p_job_city, '') || ' ' || coalesce(p_job_detail, '') || ' ' || coalesce(p_job_label, '');
    v_auto := coalesce((p_partner_area ->> 'autoExpand')::boolean, false);
    v_prov_name := p_partner_area ->> 'provinceName';

    if v_prov_name is not null and length(trim(v_prov_name)) > 0 then
      v_same_metro := public.fn_castnow_vn_cities_equivalent(p_job_city, v_prov_name);
    end if;

    for kv in select * from jsonb_each(p_partner_area -> 'wardsByProvince')
    loop
      if jsonb_typeof(kv.value) <> 'array' then
        continue;
      end if;
      for wn in select jsonb_array_elements_text(kv.value)
      loop
        if length(trim(wn)) < 2 then
          continue;
        end if;
        if position(lower(unaccent(trim(wn))) in lower(unaccent(v_hay))) > 0 then
          v_ward_hit := true;
          exit;
        end if;
      end loop;
      exit when v_ward_hit;
    end loop;

    if v_same_metro and (v_ward_hit or v_auto) then
      return true;
    end if;
    return false;
  end if;

  -- Fallback: service_areas vs city
  if p_service_areas is null or cardinality(p_service_areas) = 0 then
    return false;
  end if;
  return exists (
    select 1
    from unnest(p_service_areas) as sa_txt
    where public.fn_castnow_vn_cities_equivalent(sa_txt, p_job_city)
  );
end;
$$;

create or replace function public.trg_marketplace_job_posts_fanout_new_job_notify()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_title text := 'Công việc mới gần khu vực của bạn';
  v_body text;
  v_code text := coalesce(NEW.public_code, '');
  v_match_count integer := 0;
  r record;
  v_blocked boolean;
begin
  if tg_op <> 'INSERT' then
    return NEW;
  end if;

  v_body := trim(both ' ·' from (NEW.service_title || case when length(v_code) > 0 then ' · Mã ' || v_code else '' end));

  for r in
    select
      wp.user_id,
      wp.service_areas,
      wp.partner_casting_area,
      pr.push_token
    from public.worker_profiles wp
    inner join public.profiles pr on pr.id = wp.user_id
    where pr.role = 'worker'
      and pr.is_active = true
  loop
    select exists (
      select 1
      from public.customer_tasker_links ctl
      where ctl.customer_id = NEW.customer_id
        and ctl.worker_id = r.user_id
        and ctl.link_type = 'blocked'
    )
    into v_blocked;

    if v_blocked then
      continue;
    end if;

    if not public.fn_castnow_worker_region_matches_job(
      NEW.city,
      NEW.address_detail,
      NEW.address_label,
      coalesce(r.service_areas, '{}'),
      r.partner_casting_area
    ) then
      continue;
    end if;

    insert into public.app_notifications (
      target_user_id,
      target_city,
      event_type,
      title,
      body,
      payload
    )
    values (
      r.user_id,
      NEW.city,
      'new_job',
      v_title,
      v_body,
      jsonb_build_object(
        'event_type', 'new_job',
        'jobId', NEW.id::text
      )
    );

    v_match_count := v_match_count + 1;
  end loop;

  -- Giữ hành vi cũ: nếu không ai khớp khu vực, vẫn ghi 1 dòng theo city (feed theo thành phố; không push Expo).
  if v_match_count = 0 then
    insert into public.app_notifications (
      target_city,
      event_type,
      title,
      body,
      payload
    )
    values (
      NEW.city,
      'new_job',
      v_title,
      v_body,
      jsonb_build_object(
        'event_type', 'new_job',
        'jobId', NEW.id::text
      )
    );
  end if;

  return NEW;
end;
$$;

drop trigger if exists trg_marketplace_job_posts_fanout_new_job_notify on public.marketplace_job_posts;

create trigger trg_marketplace_job_posts_fanout_new_job_notify
after insert on public.marketplace_job_posts
for each row
execute function public.trg_marketplace_job_posts_fanout_new_job_notify();

comment on function public.trg_marketplace_job_posts_fanout_new_job_notify() is
  'Sau khi có tin casting mới: ghi app_notifications theo từng đối tác khớp khu vực (push qua webhook expo-push-notify).';
