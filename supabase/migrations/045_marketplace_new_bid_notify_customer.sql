-- Push / in-app cho **khách** khi có **chào giá mới** (INSERT marketplace_job_bids).
-- Trước đây chỉ có feed trong app (CustomerNotificationFeedContext), không có INSERT app_notifications → webhook Expo.
--
-- Cần: Database Webhook INSERT app_notifications + Edge expo-push-notify (giống tin mới cho đối tác).

create or replace function public.trg_marketplace_job_bids_notify_customer_new_bid()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job record;
  v_amt bigint;
  v_fmt text;
  v_body text;
begin
  if tg_op <> 'INSERT' then
    return NEW;
  end if;

  select j.id, j.customer_id, j.public_code, j.service_title, j.status
  into v_job
  from public.marketplace_job_posts j
  where j.id = NEW.job_id;

  if not found then
    return NEW;
  end if;

  if v_job.status is distinct from 'open'::public.marketplace_job_status then
    return NEW;
  end if;

  v_amt := floor(NEW.quote_amount)::bigint;
  v_fmt := replace(trim(to_char(v_amt::numeric, 'FM999,999,999,999')), ',', '.');

  v_body :=
    trim(
      both ' ' from (
        coalesce(nullif(trim(NEW.worker_name), ''), 'Đối tác')
        || ' chào giá '
        || v_fmt
        || ' đ. Mã '
        || coalesce(nullif(trim(v_job.public_code), ''), left(v_job.id::text, 10))
      )
    );

  insert into public.app_notifications (
    target_user_id,
    event_type,
    title,
    body,
    payload
  )
  values (
    v_job.customer_id,
    'new_bid',
    'Có chào giá mới',
    v_body,
    jsonb_build_object(
      'event_type', 'new_bid',
      'jobId', NEW.job_id::text,
      'bidId', NEW.id::text
    )
  );

  return NEW;
end;
$$;

drop trigger if exists trg_marketplace_job_bids_notify_customer_new_bid on public.marketplace_job_bids;

create trigger trg_marketplace_job_bids_notify_customer_new_bid
after insert on public.marketplace_job_bids
for each row
execute function public.trg_marketplace_job_bids_notify_customer_new_bid();

comment on function public.trg_marketplace_job_bids_notify_customer_new_bid() is
  'Sau khi đối tác gửi chào giá: ghi app_notifications cho khách (push qua webhook expo-push-notify).';
