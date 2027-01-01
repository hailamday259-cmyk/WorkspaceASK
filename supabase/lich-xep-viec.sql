-- Hẹn giờ cho hàng đợi tự giao việc, 15 phút một lượt.
--
-- CHẠY FILE NÀY TRÊN SUPABASE THẬT, không qua `supabase db push` — nó cần
-- khoá bí mật mà anh tự điền, không nên nằm trong repo.
--
-- ĐỌC KỸ TRƯỚC KHI BẬT: từ lúc chạy file này, AI sẽ tiêu token mà không ai
-- bấm nút. Cửa an toàn duy nhất là cờ chuan_skill.tu_chay_duoc, mặc định TẮT
-- cho mọi bước chuẩn. Nên bật lịch KHÔNG làm gì cả cho tới khi anh bật cờ
-- cho từng bước một trong app. Đó là cố ý: mở từng cái, có chủ ý.
--
-- Trước khi chạy:
--   1. Bật hai tiện ích: Dashboard → Database → Extensions: pg_cron, pg_net
--   2. Đặt bí mật cho Edge Function:
--        supabase secrets set XEP_SECRET=<chuỗi ngẫu nhiên dài>
--      Sinh chuỗi:  openssl rand -hex 32
--   3. Deploy hàm:
--        npx supabase functions deploy xep-viec --use-api
--   4. Khai tên miền cho từng dự án (cột du_an.ten_mien). Dự án chưa khai
--      thì việc của nó vào hàng đợi rồi hỏng với lý do "chưa khai tên miền".
--   5. Thay <DU_AN> và <XEP_SECRET> dưới đây rồi chạy trong SQL Editor.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Gỡ lịch cũ nếu chạy lại file này, để không có hai lịch cùng bắn.
select cron.unschedule('xep-viec') where exists (
  select 1 from cron.job where jobname = 'xep-viec'
);

-- 15 phút một lượt. Mỗi lượt chạy TỐI ĐA 3 việc (hằng số MOI_LUOT trong hàm),
-- nên nhiều nhất là 12 việc một giờ — đủ để việc không nằm chờ lâu, mà không
-- đủ để một đêm chạy hỏng tiêu sạch hạn mức.
select cron.schedule(
  'xep-viec',
  '*/15 * * * *',
  $job$
  select net.http_post(
    url := 'https://<DU_AN>.supabase.co/functions/v1/xep-viec',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-xep-secret', '<XEP_SECRET>'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 280000
  );
  $job$
);

-- Tắt lịch mà không xoá:
--   update cron.job set active = false where jobname = 'xep-viec';
-- Bật lại:
--   update cron.job set active = true  where jobname = 'xep-viec';
-- Xoá hẳn:
--   select cron.unschedule('xep-viec');
--
-- Xem lịch đã đặt:
--   select jobname, schedule, active from cron.job;
-- Xem các lần gọi gần đây:
--   select jobname, status, return_message, start_time
--   from cron.job_run_details where jobname = 'xep-viec'
--   order by start_time desc limit 10;
--
-- pg_cron chỉ ghi lại việc GỌI hàm thành công hay không. Muốn biết hàng đợi
-- thật sự làm được gì thì xem bảng hang_doi_agent:
--   select trang_thai, count(*) from hang_doi_agent group by 1;
--   select viec_id, lan_thu, loi from hang_doi_agent
--    where trang_thai = 'hong' order by tao_luc desc limit 10;
--
-- Chưa có màn quản lý lịch trong app — bật tắt bằng SQL ở đây. Đó là giới
-- hạn đã biết của đợt này, không phải thiếu sót bị bỏ quên.
