-- =====================================================================
-- ASK Group Workspace · lược đồ nền
-- Postgres 16 / Supabase. Chạy theo thứ tự 0001 → 0002 → 0003.
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------- enum

-- 4 vai trò theo quyết định ngày 22/12/2026:
--   quan_tri  — giám sát toàn công ty, can thiệp trực tiếp mọi dự án
--   quan_ly   — kiểm duyệt và theo dõi tiến độ các dự án mình phụ trách
--   nhan_vien — tự giao việc cho bản thân, xem timeline và kế hoạch
--   chi_xem   — chỉ đọc, không ghi bất cứ thứ gì
create type vai_tro as enum ('quan_tri', 'quan_ly', 'nhan_vien', 'chi_xem');

create type trang_thai_viec as enum (
  'chua_lam', 'dang_lam', 'ai_dang_chay', 'cho_nguoi', 'dang_dung', 'xong', 'huy'
);

create type loai_du_an as enum ('day', 'duy_tri');

-- Lịch do agent đề xuất đi qua 3 trạng thái. Agent không bao giờ ghi
-- thẳng vào bảng viec — nó ghi vào de_xuat_lich, người duyệt mới áp.
create type trang_thai_de_xuat as enum ('cho_duyet', 'da_duyet', 'tu_choi', 'het_han');

create type trang_thai_ho_tro as enum ('cho_nhan', 'da_nhan', 'tu_choi');

-- --------------------------------------------------------------- người

-- Nối 1-1 với auth.users của Supabase. Trên Postgres thuần (khi chạy
-- kiểm thử lược đồ) không có auth.users nên khoá ngoại được bỏ qua.
create table nguoi (
  id          uuid primary key default gen_random_uuid(),
  email       text not null unique,
  ho_ten      text not null,
  vai_tro     vai_tro not null default 'nhan_vien',
  quy_gio_ngay numeric(4,1) not null default 6.0
    check (quy_gio_ngay > 0 and quy_gio_ngay <= 24),
  dang_lam_viec boolean not null default true,
  tao_luc     timestamptz not null default now()
);

comment on column nguoi.quy_gio_ngay is
  'Số giờ làm việc thực tế mỗi ngày. Bộ xếp lịch dùng để phát hiện quá tải.';

-- --------------------------------------------------------------- dự án

create table du_an (
  id            uuid primary key default gen_random_uuid(),
  ma            text not null unique,
  ten           text not null,
  khach_hang    text,
  so_hop_dong   text,
  loai          loai_du_an not null default 'day',
  ngay_bat_dau  date,
  ngay_ket_thuc date,
  phu_trach_id  uuid references nguoi(id) on delete set null,
  dang_chay     boolean not null default true,
  tao_luc       timestamptz not null default now(),
  check (ngay_ket_thuc is null or ngay_bat_dau is null
         or ngay_ket_thuc >= ngay_bat_dau)
);

-- Ai được vào dự án nào. Quản trị không cần dòng ở đây — vai trò của họ
-- đã cho quyền toàn công ty.
create table thanh_vien_du_an (
  du_an_id uuid not null references du_an(id) on delete cascade,
  nguoi_id uuid not null references nguoi(id) on delete cascade,
  la_quan_ly boolean not null default false,
  primary key (du_an_id, nguoi_id)
);

-- ------------------------------------------------------- định mức giờ

-- "viết 1 bài 1500 từ = 4h". Thiếu bảng này thì không có khái niệm
-- quá tải, và lịch sinh ra chỉ là danh sách có gắn ngày.
create table dinh_muc_viec (
  id        uuid primary key default gen_random_uuid(),
  ma        text not null unique,
  ten       text not null,
  gio_uoc   numeric(5,2) not null check (gio_uoc > 0),
  nhom      text,
  ghi_chu   text
);

-- ---------------------------------------------------------------- việc

create table viec (
  id            uuid primary key default gen_random_uuid(),
  ma            text unique,
  ten           text not null,
  mo_ta         text,
  du_an_id      uuid references du_an(id) on delete cascade,
  dinh_muc_id   uuid references dinh_muc_viec(id) on delete set null,
  nguoi_lam_id  uuid references nguoi(id) on delete set null,
  nguoi_tao_id  uuid references nguoi(id) on delete set null,
  viec_cha_id   uuid references viec(id) on delete cascade,
  trang_thai    trang_thai_viec not null default 'chua_lam',
  uu_tien       smallint not null default 3 check (uu_tien between 1 and 5),
  gio_uoc       numeric(5,2) check (gio_uoc is null or gio_uoc > 0),
  bat_dau       date,
  han           date,
  xong_luc      timestamptz,
  -- true khi việc do agent tạo và đã được người duyệt áp vào
  tu_agent      boolean not null default false,
  tao_luc       timestamptz not null default now(),
  sua_luc       timestamptz not null default now(),
  check (han is null or bat_dau is null or han >= bat_dau)
);

create index viec_du_an_idx     on viec (du_an_id);
create index viec_nguoi_lam_idx on viec (nguoi_lam_id);
create index viec_han_idx       on viec (han) where trang_thai <> 'xong';

-- Việc B chỉ bắt đầu sau khi việc A xong. Bộ xếp lịch đọc bảng này.
create table phu_thuoc_viec (
  viec_id    uuid not null references viec(id) on delete cascade,
  phu_thuoc_vao_id uuid not null references viec(id) on delete cascade,
  primary key (viec_id, phu_thuoc_vao_id),
  check (viec_id <> phu_thuoc_vao_id)
);

-- Nhân viên tự giao việc cho mình, nhưng được nhờ người khác hỗ trợ.
-- Người được nhờ phải bấm nhận — không ai bị gán việc sau lưng.
create table yeu_cau_ho_tro (
  id          uuid primary key default gen_random_uuid(),
  viec_id     uuid not null references viec(id) on delete cascade,
  nguoi_nho_id uuid not null references nguoi(id) on delete cascade,
  nguoi_duoc_nho_id uuid not null references nguoi(id) on delete cascade,
  loi_nhan    text,
  trang_thai  trang_thai_ho_tro not null default 'cho_nhan',
  tao_luc     timestamptz not null default now(),
  tra_loi_luc timestamptz,
  check (nguoi_nho_id <> nguoi_duoc_nho_id)
);

-- ----------------------------------------------------------------- KPI

create table kpi (
  id           uuid primary key default gen_random_uuid(),
  du_an_id     uuid not null references du_an(id) on delete cascade,
  ten          text not null,
  moc          text,
  muc_tieu_thang numeric(12,2),
  muc_tieu_cuoi  numeric(12,2),
  don_vi       text,
  tao_luc      timestamptz not null default now()
);

create table kpi_thuc_te (
  id       uuid primary key default gen_random_uuid(),
  kpi_id   uuid not null references kpi(id) on delete cascade,
  ky       date not null,
  gia_tri  numeric(12,2) not null,
  nhap_boi_id uuid references nguoi(id) on delete set null,
  nhap_luc timestamptz not null default now(),
  unique (kpi_id, ky)
);

-- -------------------------------------------------------------- lịch nghỉ

create table ngay_nghi (
  ngay     date not null,
  nguoi_id uuid references nguoi(id) on delete cascade,
  ly_do    text,
  -- nguoi_id null = nghỉ toàn công ty (lễ, tết)
  primary key (ngay, nguoi_id)
);
-- Khoá chính không chặn được trùng khi nguoi_id là null, nên cần thêm:
create unique index ngay_nghi_toan_cty_idx on ngay_nghi (ngay)
  where nguoi_id is null;

-- ------------------------------------------------------------ chat agent

create table phien_chat (
  id        uuid primary key default gen_random_uuid(),
  du_an_id  uuid references du_an(id) on delete cascade,
  nguoi_id  uuid not null references nguoi(id) on delete cascade,
  tieu_de   text,
  tao_luc   timestamptz not null default now(),
  sua_luc   timestamptz not null default now()
);

create table tin_nhan (
  id         uuid primary key default gen_random_uuid(),
  phien_id   uuid not null references phien_chat(id) on delete cascade,
  vai        text not null check (vai in ('user', 'assistant', 'tool', 'system')),
  noi_dung   jsonb not null,
  model      text,
  token_vao  integer,
  token_ra   integer,
  tao_luc    timestamptz not null default now()
);

create index tin_nhan_phien_idx on tin_nhan (phien_id, tao_luc);

-- --------------------------------------------- đề xuất lịch của agent

-- Agent ghi vào đây, KHÔNG ghi thẳng vào bảng viec.
-- viec_de_xuat giữ nguyên hình dạng việc sẽ tạo, dưới dạng jsonb,
-- kèm kết quả xếp lịch (ngày, người, cảnh báo quá tải).
create table de_xuat_lich (
  id            uuid primary key default gen_random_uuid(),
  phien_id      uuid references phien_chat(id) on delete set null,
  nguoi_yeu_cau_id uuid not null references nguoi(id) on delete cascade,
  tom_tat       text not null,
  viec_de_xuat  jsonb not null,
  canh_bao      jsonb not null default '[]'::jsonb,
  trang_thai    trang_thai_de_xuat not null default 'cho_duyet',
  nguoi_duyet_id uuid references nguoi(id) on delete set null,
  duyet_luc     timestamptz,
  ly_do_tu_choi text,
  tao_luc       timestamptz not null default now(),
  het_han_luc   timestamptz not null default now() + interval '7 days'
);

create index de_xuat_cho_duyet_idx on de_xuat_lich (trang_thai, tao_luc)
  where trang_thai = 'cho_duyet';

-- ------------------------------------------------------------- nhật ký

-- Ghi mọi thay đổi quan trọng: ai sửa, sửa gì, agent hay người.
create table nhat_ky (
  id        bigserial primary key,
  bang      text not null,
  ban_ghi_id uuid,
  hanh_dong text not null,
  nguoi_id  uuid references nguoi(id) on delete set null,
  boi_agent boolean not null default false,
  truoc     jsonb,
  sau       jsonb,
  tao_luc   timestamptz not null default now()
);

create index nhat_ky_ban_ghi_idx on nhat_ky (bang, ban_ghi_id, tao_luc desc);

-- --------------------------------------------------------- tự cập nhật

create or replace function cap_nhat_sua_luc() returns trigger
language plpgsql as $$
begin
  new.sua_luc := now();
  return new;
end;
$$;

create trigger viec_sua_luc before update on viec
  for each row execute function cap_nhat_sua_luc();

create trigger phien_chat_sua_luc before update on phien_chat
  for each row execute function cap_nhat_sua_luc();

-- Đánh dấu thời điểm xong để báo cáo khỏi phải đoán.
create or replace function dat_xong_luc() returns trigger
language plpgsql as $$
begin
  if new.trang_thai = 'xong' and coalesce(old.trang_thai, 'chua_lam') <> 'xong' then
    new.xong_luc := now();
  elsif new.trang_thai <> 'xong' then
    new.xong_luc := null;
  end if;
  return new;
end;
$$;

create trigger viec_xong_luc before update on viec
  for each row execute function dat_xong_luc();
