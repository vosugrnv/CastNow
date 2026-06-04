-- Refresh seeded promotion copy for CastNow (replaces legacy TaskNow / service-provider wording).
-- Rows use fixed ids from 012_customer_tasker_links_promotions.sql.

update public.app_promotions
set
  title = 'Giảm 15% đơn đầu tiên',
  description = 'Áp dụng cho khách mới khi hoàn tất buổi chụp hoặc tin casting đầu tiên trên CastNow.'
where id = 'a1000000-0000-4000-8000-000000000001';

update public.app_promotions
set
  title = 'Mã CASTNOW20',
  description = 'Giảm tối đa 50.000đ cho đơn từ 300.000đ. Nhập mã khi thanh toán hoặc khi chốt mẫu (nếu được hỗ trợ).',
  code = 'CASTNOW20'
where id = 'a1000000-0000-4000-8000-000000000002';

update public.app_promotions
set
  description = 'Phí nền tảng ưu đãi cho các buổi chụp cuối tuần — chi tiết trong tin nhắn chốt lịch.'
where id = 'a1000000-0000-4000-8000-000000000003';
