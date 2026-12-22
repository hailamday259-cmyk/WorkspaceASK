-- Sửa lỗi trong 0001: bảng ngay_nghi đặt khoá chính (ngay, nguoi_id), mà cột
-- nằm trong khoá chính của Postgres luôn NOT NULL. Vì vậy dòng nghỉ lễ toàn
-- công ty (nguoi_id null) KHÔNG chèn được, trái đúng ý định ghi trong bảng —
-- 0001 còn tạo sẵn chỉ mục ngay_nghi_toan_cty_idx cho trường hợp đó, nhưng
-- khoá chính khiến nó không bao giờ dùng tới.
--
-- Bỏ khoá chính, thay bằng chỉ mục duy nhất từng phần cho nghỉ riêng.
-- Nghỉ chung đã có ngay_nghi_toan_cty_idx từ 0001 lo.

alter table ngay_nghi drop constraint if exists ngay_nghi_pkey;
alter table ngay_nghi alter column nguoi_id drop not null;

create unique index if not exists ngay_nghi_rieng_uniq
  on ngay_nghi (ngay, nguoi_id)
  where nguoi_id is not null;

-- Bộ xếp lịch đọc ngày nghỉ theo khoảng ngày mỗi lần chạy.
create index if not exists ngay_nghi_ngay_idx on ngay_nghi (ngay);
