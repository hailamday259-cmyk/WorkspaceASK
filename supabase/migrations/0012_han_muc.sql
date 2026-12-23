-- Hạn mức AI đọc từ header của chính lần gọi model.
--
-- Vì sao phải LƯU chứ không hỏi lại mỗi lần: OpenAI không có đường nào hỏi
-- "còn bao nhiêu hạn mức" mà không tốn một lần gọi. Thứ duy nhất không tốn
-- thêm gì là mấy header đi kèm lần gọi vừa rồi. Nên mỗi lần agent chạy, ghi
-- lại một dòng; màn hình đọc dòng mới nhất.
--
-- Mỗi dòng là ảnh chụp TẠI LÚC ĐÓ, không phải tình trạng hiện tại. Cột `luc`
-- là bắt buộc, và màn hình phải so `luc` với cửa sổ hồi để biết số còn nói
-- được gì không. Vẽ số cũ như số hiện tại là dựng lại đúng cái đồng hồ bịa
-- của bản mẫu, chỉ khác là lần này bịa bằng dữ liệu thật đã hết hạn.

create table han_muc_ai (
  id             uuid primary key default gen_random_uuid(),
  luc            timestamptz not null default now(),
  nha            text        not null,
  mo_hinh        text,
  -- Để null khi OpenAI không gửi header đó. Tài liệu ghi "Responses CAN
  -- include", nên thiếu là bình thường. Null nghĩa là KHÔNG BIẾT, và màn hình
  -- phải hiện "chưa biết" chứ không hiện 0%.
  con_luot       integer,
  tong_luot      integer,
  hoi_luot_giay  numeric,
  con_token      integer,
  tong_token     integer,
  hoi_token_giay numeric,
  ton_vao        integer,
  ton_ra         integer,
  nguoi_id       uuid references nguoi(id) on delete set null
);

create index han_muc_ai_luc on han_muc_ai (luc desc);

alter table han_muc_ai enable row level security;

-- Ai đã đăng nhập cũng xem được: đây là hạn mức chung của công ty, giấu đi thì
-- người ta không hiểu vì sao agent chạy chậm hay bị từ chối.
create policy han_muc_doc on han_muc_ai for select
  using (auth.uid() is not null);

-- Ghi: chỉ người có quyền ghi, và chỉ ghi dòng mang tên chính mình. Không cho
-- sửa hay xoá — đây là nhật ký, sửa được thì không còn là nhật ký.
create policy han_muc_them on han_muc_ai for insert
  with check (co_quyen_ghi() and nguoi_id = auth.uid());
