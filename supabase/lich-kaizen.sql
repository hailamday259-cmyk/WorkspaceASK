-- Hẹn giờ cho Kaizen chạy mỗi đêm.
--
-- CHẠY FILE NÀY TRÊN SUPABASE THẬT, không qua `supabase db push` — nó cần
-- khoá bí mật mà anh tự điền, không nên nằm trong repo.
--
-- Trước khi chạy:
--   1. Bật hai tiện ích trong Dashboard → Database → Extensions: pg_cron, pg_net
--   2. Đặt bí mật cho Edge Function:
--        supabase secrets set KAIZEN_SECRET=<chuỗi ngẫu nhiên dài>
--      Sinh chuỗi:  openssl rand -hex 32
--   3. Thay <DU_AN> và <KAIZEN_SECRET> dưới đây rồi chạy trong SQL Editor.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Gỡ lịch cũ nếu chạy lại file này, để không có hai lịch cùng bắn.
select cron.unschedule('kaizen-dem') where exists (
  select 1 from cron.job where jobname = 'kaizen-dem'
);

-- 2h sáng mỗi ngày, giờ UTC — tức 9h sáng giờ Việt Nam.
-- Đổi giờ thì sửa hai số đầu.
select cron.schedule(
  'kaizen-dem',
  '0 2 * * *',
  $job$
  select net.http_post(
    url := 'https://<DU_AN>.supabase.co/functions/v1/kaizen',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-kaizen-secret', '<KAIZEN_SECRET>'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 280000
  );
  $job$
);

-- Xem lịch đã đặt:
--   select jobname, schedule, active from cron.job;
-- Xem các lần chạy gần đây:
--   select jobname, status, return_message, start_time
--   from cron.job_run_details order by start_time desc limit 10;
--
-- Lưu ý: pg_cron chỉ ghi lại việc GỌI hàm thành công hay không. Kết quả của
-- lần quét nằm ở bảng lan_quet và trên màn Kaizen AI — xem ở đó mới biết lần
-- quét làm được gì, hay bị bỏ qua vì ô tick đang tắt.
