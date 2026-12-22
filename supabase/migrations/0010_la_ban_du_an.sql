-- =====================================================================
-- La bàn dự án — bộ hồ sơ khách mà agent phải đọc trước khi làm bất cứ việc gì
--
-- Hai bảng, cố ý tách:
--   muc_ho_so   — DANH MỤC các mục (C-DA-01 … C-DA-16). Dùng chung mọi dự án.
--   ho_so_du_an — NỘI DUNG của từng mục ở từng dự án, kèm trạng thái duyệt.
--
-- Gộp một bảng thì thêm một dự án là phải chép lại cả danh mục, rồi sửa tên
-- một mục là phải sửa ở mọi dự án. Tách ra thì danh mục sửa một chỗ.
--
-- Luồng: nhân viên điền (nhap) → gửi duyệt (cho_duyet) → quản lý hoặc quản trị
-- duyệt (da_duyet). Agent CHỈ đọc bản đã duyệt. Ép ở Postgres, không ở giao
-- diện.
-- =====================================================================

create type trang_thai_ho_so as enum ('nhap', 'cho_duyet', 'da_duyet');

-- --------------------------------------------------------- danh mục mục

create table muc_ho_so (
  ma          text primary key,
  ten         text not null,
  -- Mô tả dạng nhập để người điền biết cần gì: "Chữ + Tệp", "Bảng",
  -- "Bảng KPI + Chữ + Bảng". Để chữ tự do vì mỗi mục một kiểu, đóng cứng
  -- thành enum là chặn luôn mục mới.
  dang_nhap   text not null default 'Chữ',
  -- Tên tệp trong kho GitHub của khách, ví dụ
  -- ho-so-khach/C-DA-02-pham-vi-tung-dich-vu.md
  tep_mau     text,
  -- Ô nào ở bản cũ gộp vào mục này. Chỉ để người đang chuyển dữ liệu biết
  -- đường, không dùng để tính toán gì.
  o_cu_gop_vao text,
  thu_tu      int not null default 0,
  dang_dung   boolean not null default true
);

comment on table muc_ho_so is
  'Danh mục các mục của La bàn dự án. Mã giữ nguyên dạng C-DA-nn theo quy ước đang dùng.';

insert into muc_ho_so (ma, ten, dang_nhap, tep_mau, o_cu_gop_vao, thu_tu) values
  ('C-DA-01','Thẻ dự án','Chữ + Tệp','README.md','Thông tin cơ bản',1),
  ('C-DA-02','Phạm vi từng dịch vụ','Bảng','ho-so-khach/C-DA-02-pham-vi-tung-dich-vu.md',null,2),
  ('C-DA-03','KPI cam kết, mốc nghiệm thu','Bảng KPI + Chữ + Bảng','ho-so-khach/C-DA-03-kpi-cam-ket-moc-nghiem-thu.md','Tab KPI cũ',3),
  ('C-DA-05','Mục tiêu kinh doanh','Chữ','ho-so-khach/C-DA-05-muc-tieu-kinh-doanh.md',null,5),
  ('C-DA-06','Brand guideline, điều cấm','Tệp + Chữ','ho-so-khach/C-DA-06-brand-guideline-dieu-cam.md','Giọng văn, Điều không được nói',6),
  ('C-DA-08','Người duyệt phía khách','Bảng','ho-so-khach/C-DA-08-nguoi-duyet-phia-khach.md','Viết bài với agent: khách duyệt',8),
  ('C-DA-12','Tiêu chuẩn riêng','Bảng + Chữ','ho-so-khach/C-DA-12-tieu-chuan-rieng.md','Tiêu chuẩn content, offpage',12),
  ('C-DA-13','Hồ sơ doanh nghiệp','Chữ + Tệp','ho-so-khach/C-DA-13-ho-so-doanh-nghiep.md','Tên doanh nghiệp, Tên thương hiệu, NAP',13),
  ('C-DA-14','Sản phẩm, dịch vụ, giá','Bảng + Chữ + Tệp','ho-so-khach/C-DA-14-san-pham-dich-vu-gia.md','Sản phẩm / dịch vụ chính',14),
  ('C-DA-15','Khách hàng mục tiêu','Chữ','ho-so-khach/C-DA-15-khach-hang-muc-tieu.md','Khách hàng mục tiêu',15),
  ('C-DA-16','Đối thủ','Bảng','ho-so-khach/C-DA-16-doi-thu.md','Đối thủ',16);

-- Mã nhảy cóc (thiếu 04, 07, 09, 10, 11) là đúng với quy ước đang dùng, không
-- phải sót. Đừng "sửa" cho liền mạch: mã đã in trong tài liệu và tên tệp.

-- ------------------------------------------------------ nội dung từng dự án

create table ho_so_du_an (
  id          uuid primary key default gen_random_uuid(),
  du_an_id    uuid not null references du_an(id) on delete cascade,
  muc_ma      text not null references muc_ho_so(ma) on update cascade,
  noi_dung    text,
  tep_github  text,
  trang_thai  trang_thai_ho_so not null default 'nhap',
  nguoi_sua_id   uuid references nguoi(id) on delete set null default auth.uid(),
  nguoi_duyet_id uuid references nguoi(id) on delete set null,
  duyet_luc   timestamptz,
  tao_luc     timestamptz not null default now(),
  sua_luc     timestamptz not null default now(),
  unique (du_an_id, muc_ma)
);

create index ho_so_du_an_idx on ho_so_du_an (du_an_id, trang_thai);

create trigger ho_so_du_an_sua_luc before update on ho_so_du_an
  for each row execute function cap_nhat_sua_luc();

create trigger ho_so_du_an_nhat_ky
  after insert or update or delete on ho_so_du_an
  for each row execute function ghi_nhat_ky();

-- Kho GitHub của khách, ví dụ seodo-khach-kh0075.
alter table khach_hang add column kho_github text;

-- Gói ngành: tổng hợp các ngành nghề doanh nghiệp kinh doanh. Nhiều giá trị,
-- nên để mảng chứ không nhồi vào một ô chữ rồi sau phải tách bằng dấu phẩy.
alter table khach_hang add column goi_nganh text[] not null default '{}'::text[];

comment on column khach_hang.goi_nganh is
  'Các ngành nghề doanh nghiệp kinh doanh. Khác cột nganh (ngành chính hiện cạnh tên).';

-- ---------------------------------------------------------------- RLS

alter table muc_ho_so enable row level security;
alter table ho_so_du_an enable row level security;

-- Danh mục: ai đăng nhập cũng đọc. Chỉ quản trị sửa — thêm hay đổi tên một mục
-- là đổi cho toàn công ty.
create policy muc_doc on muc_ho_so for select using (auth.uid() is not null);
create policy muc_quan_tri on muc_ho_so for all
  using (la_quan_tri()) with check (la_quan_tri());

-- Nội dung: thành viên dự án đọc được (quản trị đọc mọi dự án).
create policy ho_so_doc on ho_so_du_an for select
  using (o_trong_du_an(du_an_id));

-- Điền và sửa: người trong dự án, trừ chỉ xem. Nhưng KHÔNG tự duyệt được —
-- with check ép trạng thái chỉ được là nhap hoặc cho_duyet.
create policy ho_so_dien on ho_so_du_an for insert
  with check (
    co_quyen_ghi() and o_trong_du_an(du_an_id)
    and (quan_ly_du_an(du_an_id) or trang_thai in ('nhap', 'cho_duyet'))
  );

-- using: ai ĐỘNG được vào dòng này. Phải chặn bản ĐÃ DUYỆT, nếu không nhân
-- viên hạ nó về 'nhap' rồi sửa thoải mái — cổng duyệt coi như không có, mà
-- agent thì chỉ đọc bản đã duyệt. Bộ kiểm la_ban_rls.sh bắt được đúng lỗ này.
-- Muốn sửa lại mục đã duyệt thì nhờ quản lý mở khoá, đó là điều mong muốn.
create policy ho_so_sua on ho_so_du_an for update
  using (
    co_quyen_ghi() and o_trong_du_an(du_an_id)
    and (quan_ly_du_an(du_an_id) or trang_thai <> 'da_duyet')
  )
  with check (
    co_quyen_ghi() and o_trong_du_an(du_an_id)
    and (quan_ly_du_an(du_an_id) or trang_thai in ('nhap', 'cho_duyet'))
  );

create policy ho_so_xoa on ho_so_du_an for delete
  using (quan_ly_du_an(du_an_id));
