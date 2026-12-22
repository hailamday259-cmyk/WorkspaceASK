-- Kaizen: Claude soi kết quả model sinh ra, đối chiếu chuẩn, rút ra bài học.
--
-- NÓI RÕ MỘT ĐIỀU, VÌ DỄ HIỂU NHẦM: đây KHÔNG phải train lại trọng số mô
-- hình. Không ai ở đây đụng được vào trọng số của OpenAI hay Anthropic.
-- Cái chạy thật là: Claude đọc sản phẩm, so với chuẩn, rút ra luật ngắn,
-- người duyệt, rồi luật đó được dán vào prompt của mọi lần sau — cho BẤT KỲ
-- model nào. Hiệu quả thực tế giống "nó học dần", nhưng cơ chế khác hẳn:
-- thấy được từng luật, sửa được, bỏ được, và không tốn tiền train.

-- ------------------------------------------------- chuẩn do người dùng đưa

create table chuan_skill (
  id         uuid primary key default gen_random_uuid(),
  ma         text not null unique,
  ten        text not null,
  -- Toàn văn chuẩn: quy trình, tiêu chí đạt, lỗi hay gặp. Càng cụ thể càng
  -- soi được; chuẩn viết chung chung thì Claude cũng chỉ chấm chung chung.
  noi_dung   text not null,
  phien_ban  int not null default 1,
  dang_dung  boolean not null default true,
  tao_luc    timestamptz not null default now(),
  sua_luc    timestamptz not null default now()
);

comment on table chuan_skill is 'Chuẩn nghề do công ty cung cấp, Claude chấm theo cái này.';

-- --------------------------------------------- sản phẩm model sinh ra

create table ket_qua_model (
  id           uuid primary key default gen_random_uuid(),
  viec_id      uuid references viec(id) on delete set null,
  chuan_ma     text references chuan_skill(ma) on delete set null,
  -- openai | claude | nguoi — ghi rõ ai làm ra, để biết model nào yếu chỗ nào.
  ben          text not null,
  mo_hinh      text,
  dau_vao      text,
  dau_ra       text not null,
  nguoi_tao_id uuid references nguoi(id) on delete set null,
  da_soi       boolean not null default false,
  tao_luc      timestamptz not null default now()
);

create index ket_qua_chua_soi_idx on ket_qua_model (tao_luc) where not da_soi;

-- ------------------------------------------------------------ lần quét

create table lan_quet (
  id             uuid primary key default gen_random_uuid(),
  bat_dau_luc    timestamptz not null default now(),
  xong_luc       timestamptz,
  trang_thai     text not null default 'dang_chay'
                 check (trang_thai in ('dang_chay', 'xong', 'loi', 'bo_qua')),
  so_ket_qua     int not null default 0,
  so_dat         int not null default 0,
  so_bai_hoc_moi int not null default 0,
  ly_do_bo_qua   text,
  loi            text,
  ton            jsonb
);

-- ------------------------------------------------------------- chấm điểm

create table danh_gia_kaizen (
  id         uuid primary key default gen_random_uuid(),
  ket_qua_id uuid not null references ket_qua_model(id) on delete cascade,
  lan_quet_id uuid references lan_quet(id) on delete set null,
  diem       smallint check (diem between 0 and 100),
  dat        boolean not null,
  -- [{muc, trich, vi_sao, sua_thanh}] — phải trích đúng chỗ sai trong bài,
  -- không nhận lời chê chung chung.
  loi        jsonb not null default '[]'::jsonb,
  tao_luc    timestamptz not null default now()
);

create index danh_gia_ket_qua_idx on danh_gia_kaizen (ket_qua_id);

-- -------------------------------------------------------------- bài học

create table bai_hoc (
  id            uuid primary key default gen_random_uuid(),
  chuan_ma      text references chuan_skill(ma) on delete cascade,
  -- Một câu luật, viết như lệnh cho model lần sau.
  noi_dung      text not null,
  vi_du_sai     text,
  vi_du_dung    text,
  so_lan_gap    int not null default 1,
  -- Mặc định cho_duyet. Để AI tự viết luật cho chính nó rồi dùng ngay là
  -- cách chắc chắn nhất để hệ thống trôi dần khỏi chuẩn mà không ai biết.
  trang_thai    text not null default 'cho_duyet'
                check (trang_thai in ('cho_duyet', 'dang_dung', 'bo')),
  nguoi_duyet_id uuid references nguoi(id) on delete set null,
  duyet_luc     timestamptz,
  tao_luc       timestamptz not null default now()
);

create index bai_hoc_dang_dung_idx on bai_hoc (chuan_ma) where trang_thai = 'dang_dung';

-- ------------------------------------------------------------- cài đặt

-- Đúng một dòng.
--
-- Khoá chính phải là uuid: trigger ghi_nhat_ky() khai `v_id uuid` rồi gán
-- new.id vào, nên bảng nào có khoá kiểu khác sẽ làm MỌI thao tác ghi lên bảng
-- đó hỏng. Dùng id boolean ở đây thì ô tick không bao giờ bật được.
-- Ràng buộc một-dòng chuyển sang cột chi_mot: luôn bằng true và unique.
create table cai_dat (
  id               uuid primary key default gen_random_uuid(),
  chi_mot          boolean not null default true unique check (chi_mot),
  -- Ô tick "Cho phép AI training Model" trên dashboard.
  cho_phep_train   boolean not null default false,
  -- Bỏ bước người duyệt bài học. Mặc định tắt, và màn hình nói rõ rủi ro.
  tu_duyet_bai_hoc boolean not null default false,
  so_bai_moi_lan   int not null default 20 check (so_bai_moi_lan between 1 and 100),
  nguoi_sua_id     uuid references nguoi(id) on delete set null,
  sua_luc          timestamptz not null default now()
);

insert into cai_dat default values;

-- ----------------------------------------------------------------- RLS

alter table chuan_skill     enable row level security;
alter table ket_qua_model   enable row level security;
alter table lan_quet        enable row level security;
alter table danh_gia_kaizen enable row level security;
alter table bai_hoc         enable row level security;
alter table cai_dat         enable row level security;

-- Chuẩn: ai cũng đọc được (nhân viên cần biết mình bị chấm theo gì).
-- Chỉ quản trị và quản lý sửa được.
create policy chuan_doc on chuan_skill for select using (true);
create policy chuan_ghi on chuan_skill for all
  using (auth_vai_tro() in ('quan_tri', 'quan_ly'))
  with check (auth_vai_tro() in ('quan_tri', 'quan_ly'));

-- Kết quả: người làm thấy của mình; quản trị quản lý thấy hết.
create policy kq_doc on ket_qua_model for select
  using (nguoi_tao_id = auth.uid() or auth_vai_tro() in ('quan_tri', 'quan_ly'));
create policy kq_them on ket_qua_model for insert with check (co_quyen_ghi());
create policy kq_sua on ket_qua_model for update
  using (auth_vai_tro() in ('quan_tri', 'quan_ly'))
  with check (auth_vai_tro() in ('quan_tri', 'quan_ly'));

create policy quet_doc on lan_quet for select using (true);
create policy quet_ghi on lan_quet for all
  using (auth_vai_tro() in ('quan_tri', 'quan_ly'))
  with check (auth_vai_tro() in ('quan_tri', 'quan_ly'));

-- Thấy đánh giá đúng bằng thấy kết quả bị đánh giá.
create policy dg_doc on danh_gia_kaizen for select
  using (exists (select 1 from ket_qua_model k where k.id = danh_gia_kaizen.ket_qua_id));
create policy dg_ghi on danh_gia_kaizen for all
  using (auth_vai_tro() in ('quan_tri', 'quan_ly'))
  with check (auth_vai_tro() in ('quan_tri', 'quan_ly'));

-- Bài học ai cũng đọc được: nó là thứ đang lái sản phẩm của họ, nên phải
-- nhìn thấy được. Chỉ quản trị và quản lý duyệt.
create policy bh_doc on bai_hoc for select using (true);
create policy bh_ghi on bai_hoc for all
  using (auth_vai_tro() in ('quan_tri', 'quan_ly'))
  with check (auth_vai_tro() in ('quan_tri', 'quan_ly'));

-- Cài đặt: ai cũng đọc, chỉ QUẢN TRỊ sửa. Bật tắt việc AI tự sửa cách làm
-- của cả công ty là quyết định của người đứng đầu, không phải của quản lý.
create policy cd_doc on cai_dat for select using (true);
create policy cd_sua on cai_dat for update
  using (la_quan_tri()) with check (la_quan_tri());

grant select on chuan_skill, ket_qua_model, lan_quet, danh_gia_kaizen, bai_hoc, cai_dat to authenticated;
grant insert, update, delete on chuan_skill, ket_qua_model, lan_quet, danh_gia_kaizen, bai_hoc to authenticated;
grant update on cai_dat to authenticated;
grant select on chuan_skill, bai_hoc, cai_dat to anon;

-- ------------------------------------------- nhật ký cho bảng nhạy cảm

-- Đổi cài đặt và duyệt bài học đều phải để lại dấu vết.
create trigger cai_dat_nhat_ky after update on cai_dat
  for each row execute function ghi_nhat_ky();
create trigger bai_hoc_nhat_ky after insert or update or delete on bai_hoc
  for each row execute function ghi_nhat_ky();
create trigger chuan_nhat_ky after insert or update or delete on chuan_skill
  for each row execute function ghi_nhat_ky();
