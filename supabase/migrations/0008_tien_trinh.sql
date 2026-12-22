-- Tiến trình chạy model.
--
-- Trước đây gọi lam-viec xong chỉ biết "đã xong, tải 5 trang, tốn 12800 token".
-- Không ai thấy model đã mở trang nào, hỏi robots.txt ra sao, bước nào hỏng.
-- Khi model viết sai mà không rõ nó dựa vào đâu thì không cách gì truy được.
--
-- Mỗi phần tử là một lần model gọi công cụ:
--   { "cong_cu": "tai_trang", "tham_so": {...}, "tom_tat": "...", "hong": false,
--     "giay": 1.4 }
-- Để jsonb chứ không phải bảng riêng: tiến trình luôn đọc kèm kết quả, không
-- bao giờ truy vấn riêng lẻ, và số bước mỗi lần chạy có hạn (tối đa 24 lượt).
alter table ket_qua_model
  add column tien_trinh jsonb not null default '[]'::jsonb;

comment on column ket_qua_model.tien_trinh is
  'Các bước model đã chạy: mỗi phần tử là một lần gọi công cụ.';
