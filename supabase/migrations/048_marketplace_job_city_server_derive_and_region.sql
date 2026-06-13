-- Đồng bộ luồng «trước khi lệch»: cột city + lọc đối tác + push.
-- 1) BEFORE INSERT/UPDATE: gán city = cùng logic app (`deriveMarketplaceJobCity` trong src/lib/vnCityMatch.ts)
--    → RPC / insert tay / app cũ đều có city chuẩn trước trigger fan-out 044.
-- 2) Giữ fn_castnow_worker_region_matches_job (đồng bộ 047): so metro + service_areas trên city+detail+label.

create or replace function public.fn_castnow_derive_marketplace_job_city(
  p_address_detail text,
  p_address_label text
)
returns text
language plpgsql
immutable
set search_path = public
as $$
declare
  v_detail text := trim(both from coalesce(p_address_detail, ''));
  v_label text := trim(both from coalesce(p_address_label, ''));
  v_combined text;
  v_mk text;
  v_chunk text;
  i int;
  parts text[];
  lo int;
  hi int;
begin
  if length(v_label) > 0 and length(v_detail) > 0 then
    v_combined := v_label || ', ' || v_detail;
  elsif length(v_label) > 0 then
    v_combined := v_label;
  elsif length(v_detail) > 0 then
    v_combined := v_detail;
  else
    v_combined := '';
  end if;

  v_mk := public.fn_castnow_vn_metro_key(v_combined);
  if v_mk = 'hanoi' then
    return 'Hà Nội';
  end if;
  if v_mk = 'hcm' then
    return 'TP.HCM';
  end if;
  if v_mk = 'danang' then
    return 'Đà Nẵng';
  end if;

  if length(v_detail) > 0 then
    parts := regexp_split_to_array(v_detail, '\s*,\s*');
    hi := coalesce(array_upper(parts, 1), 0);
    lo := coalesce(array_lower(parts, 1), 1);
    if hi >= lo then
      for i in reverse hi..lo
      loop
        v_chunk := trim(both from parts[i]);
        if length(v_chunk) = 0 then
          continue;
        end if;
        if public.fn_castnow_fold_city(v_chunk) in ('vietnam', 'vn') then
          continue;
        end if;
        return v_chunk;
      end loop;
    end if;
  end if;

  if length(v_label) > 0 then
    parts := regexp_split_to_array(v_label, '\s*,\s*');
    hi := coalesce(array_upper(parts, 1), 0);
    lo := coalesce(array_lower(parts, 1), 1);
    if hi >= lo then
      for i in reverse hi..lo
      loop
        v_chunk := trim(both from parts[i]);
        if length(v_chunk) = 0 then
          continue;
        end if;
        if public.fn_castnow_fold_city(v_chunk) in ('vietnam', 'vn') then
          continue;
        end if;
        return v_chunk;
      end loop;
    end if;
  end if;

  if length(v_detail) > 0 then
    parts := regexp_split_to_array(v_detail, '\s*,\s*');
    hi := coalesce(array_upper(parts, 1), 0);
    if hi >= coalesce(array_lower(parts, 1), 1) then
      v_chunk := trim(both from parts[hi]);
      if length(v_chunk) > 0 then
        return v_chunk;
      end if;
    end if;
  end if;

  return 'TP.HCM';
end;
$$;

comment on function public.fn_castnow_derive_marketplace_job_city(text, text) is
  'Đồng bộ với app deriveMarketplaceJobCity: metro HN/HCM/ĐN, bỏ segment chỉ quốc gia, fallback TP.HCM.';

create or replace function public.trg_marketplace_job_posts_normalize_city()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  NEW.city := public.fn_castnow_derive_marketplace_job_city(NEW.address_detail, NEW.address_label);
  return NEW;
end;
$$;

drop trigger if exists trg_marketplace_job_posts_normalize_city on public.marketplace_job_posts;

create trigger trg_marketplace_job_posts_normalize_city
before insert or update of address_detail, address_label, city
on public.marketplace_job_posts
for each row
execute function public.trg_marketplace_job_posts_normalize_city();

comment on function public.trg_marketplace_job_posts_normalize_city() is
  'Chuẩn hóa marketplace_job_posts.city trước fan-out 044 — khớp app + lọc đối tác ổn định.';

-- Đồng bộ 047 (một file để áp dự án chỉ chạy 048 vẫn đủ).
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
  v_job_text text;
  v_hay text;
  v_auto boolean;
  v_same_metro boolean := false;
  v_ward_hit boolean := false;
  kv record;
  wn text;
  v_prov_name text;
begin
  v_job_text := trim(both from (
    coalesce(p_job_city, '') || ' ' ||
    coalesce(p_job_detail, '') || ' ' ||
    coalesce(p_job_label, '')
  ));

  if p_partner_area is not null
     and (p_partner_area ->> 'version') = '1'
     and public.fn_castnow_has_ward_selections(p_partner_area) then
    v_hay := v_job_text;
    v_auto := coalesce((p_partner_area ->> 'autoExpand')::boolean, false);
    v_prov_name := p_partner_area ->> 'provinceName';

    if v_prov_name is not null and length(trim(v_prov_name)) > 0 then
      v_same_metro := public.fn_castnow_vn_cities_equivalent(v_job_text, v_prov_name);
    else
      v_same_metro := true;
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

    if v_same_metro
       and p_service_areas is not null
       and cardinality(p_service_areas) > 0
       and exists (
         select 1
         from unnest(p_service_areas) as sa_txt
         where public.fn_castnow_vn_cities_equivalent(sa_txt, v_job_text)
       ) then
      return true;
    end if;

    return false;
  end if;

  if p_service_areas is null or cardinality(p_service_areas) = 0 then
    return false;
  end if;
  return exists (
    select 1
    from unnest(p_service_areas) as sa_txt
    where public.fn_castnow_vn_cities_equivalent(sa_txt, v_job_text)
  );
end;
$$;

comment on function public.fn_castnow_worker_region_matches_job(text, text, text, text[], jsonb) is
  'Khớp khu vực tin casting: metro từ city+detail+label; casting phường + fallback service_areas (048).';
