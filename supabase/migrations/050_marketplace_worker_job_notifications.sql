-- Thông báo in-app + push (webhook INSERT app_notifications) cho **đối tác**:
-- • Sau khi gửi chào giá (INSERT bid, tin còn mở)
-- • Sau khi khách chốt báo giá (job → awaiting_partner_fee + selected_bid_id)
-- • Sau khi đơn chuyển assigned / completed

-- 1) Đối tác vừa chào giá (xác nhận đã gửi)
create or replace function public.trg_marketplace_job_bids_notify_worker_bid_sent()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job record;
  v_amt bigint;
  v_fmt text;
  v_code text;
begin
  select j.id, j.status, j.public_code into v_job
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
  v_code := coalesce(nullif(trim(v_job.public_code), ''), left(v_job.id::text, 10));

  insert into public.app_notifications (
    target_user_id,
    event_type,
    title,
    body,
    payload
  )
  values (
    NEW.worker_id,
    'worker_bid_sent',
    'Chào giá đã gửi',
    format('Bạn đã chào giá %s đồng cho đơn %s.', v_fmt, v_code),
    jsonb_build_object(
      'event_type', 'worker_bid_sent',
      'jobId', NEW.job_id::text,
      'bidId', NEW.id::text
    )
  );

  return NEW;
end;
$$;

drop trigger if exists trg_marketplace_job_bids_notify_worker_bid_sent on public.marketplace_job_bids;
create trigger trg_marketplace_job_bids_notify_worker_bid_sent
after insert on public.marketplace_job_bids
for each row
execute function public.trg_marketplace_job_bids_notify_worker_bid_sent();

comment on function public.trg_marketplace_job_bids_notify_worker_bid_sent() is
  'Sau INSERT chào giá (tin mở): ghi app_notifications cho đối tác gửi chào giá.';

-- 2) Cập nhật tin: khách chốt báo giá / gán đối tác / hoàn thành
create or replace function public.trg_marketplace_job_posts_notify_worker_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_bid record;
  v_code text;
  v_amt bigint;
  v_fmt text;
  v_cust text;
begin
  v_code := coalesce(nullif(trim(NEW.public_code), ''), left(NEW.id::text, 10));
  v_cust := coalesce(nullif(trim(NEW.customer_name), ''), 'Khách hàng');

  -- Khách chốt báo giá của bạn (chờ phí / ví đối tác)
  if NEW.selected_bid_id is not null
     and (OLD.selected_bid_id is distinct from NEW.selected_bid_id)
     and NEW.status = 'awaiting_partner_fee'::public.marketplace_job_status
  then
    select * into v_bid from public.marketplace_job_bids where id = NEW.selected_bid_id;
    if found then
      v_amt := floor(v_bid.quote_amount)::bigint;
      v_fmt := replace(trim(to_char(v_amt::numeric, 'FM999,999,999,999')), ',', '.');
      insert into public.app_notifications (
        target_user_id,
        event_type,
        title,
        body,
        payload
      )
      values (
        v_bid.worker_id,
        'worker_bid_selected',
        'Khách đã chốt báo giá của bạn',
        format(
          'Khách hàng %s — mã đơn %s — đã chốt báo giá %s đồng của bạn.',
          v_cust,
          v_code,
          v_fmt
        ),
        jsonb_build_object(
          'event_type', 'worker_bid_selected',
          'jobId', NEW.id::text,
          'bidId', NEW.selected_bid_id::text
        )
      );
    end if;
  end if;

  -- Đơn đã gán cho bạn
  if NEW.status = 'assigned'::public.marketplace_job_status
     and OLD.status is distinct from NEW.status
     and NEW.assigned_worker_id is not null
  then
    insert into public.app_notifications (
      target_user_id,
      event_type,
      title,
      body,
      payload
    )
    values (
      NEW.assigned_worker_id,
      'worker_job_assigned',
      'Đơn casting đã chốt',
      format(
        'Bạn đã được gán đơn %s (%s).',
        v_code,
        coalesce(nullif(trim(NEW.service_title), ''), 'Casting')
      ),
      jsonb_build_object('event_type', 'worker_job_assigned', 'jobId', NEW.id::text)
    );
  end if;

  -- Đơn hoàn thành
  if NEW.status = 'completed'::public.marketplace_job_status
     and OLD.status is distinct from NEW.status
     and NEW.assigned_worker_id is not null
  then
    insert into public.app_notifications (
      target_user_id,
      event_type,
      title,
      body,
      payload
    )
    values (
      NEW.assigned_worker_id,
      'worker_job_completed',
      'Đơn hoàn thành',
      format('Đơn %s đã hoàn thành.', v_code),
      jsonb_build_object('event_type', 'worker_job_completed', 'jobId', NEW.id::text)
    );
  end if;

  return NEW;
end;
$$;

drop trigger if exists trg_marketplace_job_posts_notify_worker_status on public.marketplace_job_posts;
create trigger trg_marketplace_job_posts_notify_worker_status
after update on public.marketplace_job_posts
for each row
execute function public.trg_marketplace_job_posts_notify_worker_status();

comment on function public.trg_marketplace_job_posts_notify_worker_status() is
  'Sau UPDATE tin casting: thông báo đối tác khi khách chốt báo giá / đơn assigned / completed.';
