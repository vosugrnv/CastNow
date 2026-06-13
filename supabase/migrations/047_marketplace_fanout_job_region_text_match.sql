-- Fan-out new_job: khớp khu vực theo TOÀN BỘ địa chỉ tin (city + address_detail + address_label),
-- không chỉ cột city — tránh city = "Việt Nam" / mô tả đường phố mà không có tên thành phố trong city.
-- Thêm: partner_casting_area có phường nhưng không có provinceName → không khóa v_same_metro = false vĩnh viễn.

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
  'Khớp khu vực tin casting: metro/địa chỉ từ city+detail+label (047); casting phường + fallback service_areas; thiếu provinceName trong JSON không chặn metro.';
