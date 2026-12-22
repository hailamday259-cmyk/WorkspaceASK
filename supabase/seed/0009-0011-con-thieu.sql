-- =====================================================================
-- BA MIGRATION CÒN THIẾU: 0009 khách hàng, 0010 la bàn dự án, 0011 agent
--
-- Dán cả tệp này vào Supabase → SQL Editor → Run.
--
-- Trình SQL Editor chạy CẢ TỆP như MỘT giao dịch: sai một câu là huỷ sạch,
-- không để lại nửa vời. Chạy xong thì bấm Reload schema ở Settings → API,
-- hoặc chờ một phút, rồi tải lại trang app.
--
-- An toàn với dữ liệu đang có: chỉ THÊM bảng và cột, không xoá gì.
-- Nếu báo "already exists" nghĩa là phần đó đã chạy rồi — xem ghi chú cuối tệp.
-- =====================================================================


-- ============ 0009_khach_hang.sql ============

-- =====================================================================
-- Khách hàng
--
-- Trước đây khách chỉ là một ô chữ `du_an.khach_hang`, nên không chỗ nào giữ
-- được ngành, website, đầu mối phía khách hay nhãn dịch vụ — mà màn Khách hàng
-- cần đúng những thứ đó. Tách thành bảng riêng, dự án trỏ về.
--
-- Luồng duyệt: nhân viên thêm khách thì khách nằm ở 'cho_duyet', quản lý hoặc
-- quản trị thêm thì vào thẳng 'chinh_thuc'. Quy tắc này ép ở Postgres chứ
-- không ở giao diện — ẩn nút chỉ là trang trí, ai cũng gọi thẳng API được.
-- =====================================================================

create type trang_thai_khach as enum ('cho_duyet', 'chinh_thuc', 'tu_choi');

create table khach_hang (
  id          uuid primary key default gen_random_uuid(),
  ma          text not null unique,
  ten         text not null,
  -- Tên pháp nhân đầy đủ trên hợp đồng. Khác `ten` (tên gọi tắt hằng ngày).
  ten_day_du  text,
  nganh       text,
  website     text,
  -- Một dòng tự do: tên · chức vụ · số điện thoại. Cố tình KHÔNG tách ba cột:
  -- đầu mối thật hay là hai người, hoặc chỉ có mỗi số Zalo.
  dau_moi     text,
  phu_trach_id uuid references nguoi(id) on delete set null,
  nhan        text[] not null default '{}'::text[],
  trang_thai  trang_thai_khach not null default 'cho_duyet',
  -- default auth.uid(): chính sách insert đòi nguoi_them_id phải là chính
  -- người đang đăng nhập. Để default thì giao diện quên gửi cũng không hỏng,
  -- và không ai gán nhầm sang người khác.
  nguoi_them_id  uuid references nguoi(id) on delete set null default auth.uid(),
  nguoi_duyet_id uuid references nguoi(id) on delete set null,
  duyet_luc   timestamptz,
  ghi_chu_duyet text,
  tao_luc     timestamptz not null default now(),
  sua_luc     timestamptz not null default now()
);

comment on table khach_hang is
  'Khách của công ty. Dự án trỏ về đây. Khách do nhân viên thêm phải được quản lý duyệt mới thành chính thức.';
comment on column khach_hang.nhan is
  'Nhãn dịch vụ tự do: Dự án đẩy, Duy trì, SEO trọn gói, Chỉ Ads, Nội bộ, hoặc nhãn khách tự đặt.';

create index khach_hang_trang_thai_idx on khach_hang (trang_thai);
create index khach_hang_phu_trach_idx on khach_hang (phu_trach_id) where phu_trach_id is not null;

create trigger khach_hang_sua_luc before update on khach_hang
  for each row execute function cap_nhat_sua_luc();

-- Dự án trỏ về khách. Giữ nguyên cột `khach_hang` cũ (chữ tự do) để dữ liệu
-- đang có không mất; cột mới là đường nối thật.
alter table du_an
  add column khach_hang_id uuid references khach_hang(id) on delete set null;

create index du_an_khach_idx on du_an (khach_hang_id) where khach_hang_id is not null;

-- ------------------------------------------------------------ mã khách

-- Mã dạng kh0001, cấp tự động, không để người nhập. Người nhập tay là sớm
-- muộn cũng có hai khách trùng mã rồi báo cáo cộng nhầm vào nhau.
create sequence khach_hang_ma_seq;

create or replace function cap_ma_khach() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.ma is null or new.ma = '' then
    new.ma := 'kh' || lpad(nextval('khach_hang_ma_seq')::text, 4, '0');
  end if;
  return new;
end;
$$;

create trigger khach_hang_cap_ma before insert on khach_hang
  for each row execute function cap_ma_khach();

-- ---------------------------------------------------------------- RLS

alter table khach_hang enable row level security;

-- Ai đăng nhập cũng xem được danh sách khách, kể cả chỉ xem. Khách chờ duyệt
-- cũng hiện, để người thêm còn theo dõi và sửa trong lúc chờ.
create policy khach_doc on khach_hang for select
  using (auth.uid() is not null);

-- Thêm khách: mọi vai trò trừ chỉ xem. Nhưng QUẢN LÝ và QUẢN TRỊ được đặt
-- thẳng 'chinh_thuc', nhân viên thì chỉ được 'cho_duyet'. Đây là chỗ ép quy
-- tắc duyệt; giao diện chỉ phản ánh lại.
create policy khach_them on khach_hang for insert
  with check (
    co_quyen_ghi()
    and nguoi_them_id = auth.uid()
    and (
      auth_vai_tro() in ('quan_tri', 'quan_ly')
      or trang_thai = 'cho_duyet'
    )
  );

-- Quản lý và quản trị sửa được mọi khách, gồm cả duyệt và từ chối.
create policy khach_quan_ly_sua on khach_hang for update
  using (auth_vai_tro() in ('quan_tri', 'quan_ly'))
  with check (auth_vai_tro() in ('quan_tri', 'quan_ly'));

-- Nhân viên sửa được khách CHÍNH MÌNH thêm và CHƯA được duyệt. Không tự duyệt
-- được: điều kiện with check ép trạng thái phải vẫn là 'cho_duyet'.
create policy khach_nguoi_them_sua on khach_hang for update
  using (
    auth_vai_tro() = 'nhan_vien'
    and nguoi_them_id = auth.uid()
    and trang_thai = 'cho_duyet'
  )
  with check (
    auth_vai_tro() = 'nhan_vien'
    and nguoi_them_id = auth.uid()
    and trang_thai = 'cho_duyet'
  );

-- Xoá: chỉ quản trị. Quản lý từ chối thì đặt trạng thái 'tu_choi', giữ lại dấu
-- vết ai thêm và vì sao bị từ chối, chứ không xoá sạch.
create policy khach_xoa on khach_hang for delete
  using (la_quan_tri());

-- Thêm khách vào nhật ký như các bảng khác: ai thêm, ai duyệt, ai sửa gì.
create trigger khach_hang_nhat_ky
  after insert or update or delete on khach_hang
  for each row execute function ghi_nhat_ky();

-- ============ 0010_la_ban_du_an.sql ============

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

-- ============ 0011_agent.sql ============

-- Agent: ai (hoặc cái gì) thực thi việc trong dự án.
--
-- Hai bảng, cố ý tách như danh mục La bàn:
--   agent        — DANH MỤC vai trò agent, dùng chung mọi dự án
--   agent_du_an  — agent nào được CHỌN vào dự án nào, ai phụ trách
-- Gộp một bảng thì thêm dự án là phải chép lại cả danh mục, và đổi tên một
-- agent là phải đổi ở mọi dự án.

create table agent (
  ma         text primary key,
  ten        text not null,
  -- Nhóm để màn hình xếp thành cụm, không phải để phân quyền.
  nhom       text not null default 'seo',
  mo_ta      text,
  thu_tu     int  not null default 100,
  dang_dung  boolean not null default true,
  tao_luc    timestamptz not null default now()
);

comment on table agent is
  'Danh mục vai trò agent. Nội dung từng dự án nằm ở agent_du_an.';

-- Danh sách theo ảnh anh gửi, giữ nguyên thứ tự trong ảnh.
insert into agent (ma, ten, nhom, thu_tu) values
  ('account',        'Account',                    'dieu_phoi',  10),
  ('quan-tri-da',    'Quản trị dự án',             'dieu_phoi',  20),
  ('technical-seo',  'Technical SEO',              'seo',        30),
  ('chien-luoc-seo', 'Chiến lược SEO',             'seo',        40),
  ('chuyen-doi',     'Chuyển đổi',                 'seo',        50),
  ('entity',         'Entity',                     'seo',        60),
  ('content',        'Content',                    'seo',        70),
  ('qc',             'QC',                         'seo',        80),
  ('offpage',        'Offpage',                    'seo',        90),
  ('geo',            'GEO',                        'seo',       100),
  ('chatgpt-ads',    'ChatGPT Ads',                'ads',       110),
  ('facebook-ads',   'Facebook Ads',               'ads',       120),
  ('google-ads',     'Google Ads',                 'ads',       130),
  ('viet-quang-cao', 'Viết nội dung quảng cáo',    'ads',       140),
  ('chien-luoc-mkt', 'Chiến lược marketing',       'ads',       150),
  ('doi-soat-tk',    'Đối soát tài khoản',         'noi_bo',    160),
  ('qc-phan-mem',    'QC phần mềm',                'noi_bo',    170),
  ('phan-bien',      'Phản biện',                  'noi_bo',    180),
  ('tho-skill',      'Thợ skill',                  'noi_bo',    190),
  ('tu-van-nhan-tin','Tư vấn nhắn tin',            'noi_bo',    200);

-- Chuẩn nghề tự khai agent của nó ngay trong tệp SKILL.md:
--   Agent: **Chiến lược SEO** · Mã bước SEODO: 2.3
-- Nên "luồng agent dùng được ở dự án" là phép nối thật, không phải suy đoán.
-- Để null khi chuẩn không khai, chứ không gán bừa một agent.
alter table chuan_skill add column agent_ma text references agent(ma);

create index chuan_skill_agent on chuan_skill(agent_ma) where agent_ma is not null;

create table agent_du_an (
  id              uuid primary key default gen_random_uuid(),
  du_an_id        uuid not null references du_an(id) on delete cascade,
  agent_ma        text not null references agent(ma),
  -- Người chịu trách nhiệm cho agent này ở dự án. Null = chưa ai nhận, đúng
  -- cái mà ảnh gọi là "0/2 vai trò đã có".
  nguoi_phu_trach_id uuid references nguoi(id) on delete set null,
  ghi_chu         text,
  nguoi_them_id   uuid references nguoi(id) default auth.uid(),
  tao_luc         timestamptz not null default now(),
  sua_luc         timestamptz not null default now(),
  unique (du_an_id, agent_ma)
);

comment on table agent_du_an is
  'Agent được chọn vào một dự án, kèm người phụ trách.';

create index agent_du_an_du_an on agent_du_an(du_an_id);

create trigger agent_du_an_sua_luc before update on agent_du_an
  for each row execute function cap_nhat_sua_luc();

create trigger agent_du_an_nhat_ky after insert or update or delete on agent_du_an
  for each row execute function ghi_nhat_ky();

-- ------------------------------------------------------------------ RLS

alter table agent enable row level security;
alter table agent_du_an enable row level security;

-- Danh mục: ai đăng nhập cũng đọc được, chỉ quản trị sửa.
create policy agent_doc on agent for select using (auth.uid() is not null);
create policy agent_quan_tri on agent for all
  using (la_quan_tri()) with check (la_quan_tri());

-- Chọn agent vào dự án là quyết định điều phối, nên chỉ quản lý dự án và quản
-- trị được thêm, sửa, bỏ. Nhân viên trong dự án đọc để biết mình làm với ai.
create policy agent_da_doc on agent_du_an for select
  using (o_trong_du_an(du_an_id));

create policy agent_da_them on agent_du_an for insert
  with check (quan_ly_du_an(du_an_id));

create policy agent_da_sua on agent_du_an for update
  using (quan_ly_du_an(du_an_id)) with check (quan_ly_du_an(du_an_id));

create policy agent_da_xoa on agent_du_an for delete
  using (quan_ly_du_an(du_an_id));

-- =====================================================================
-- Đã chạy rồi mà báo "already exists"?
-- Chạy riêng câu dưới để xem đang thiếu bảng nào, rồi chỉ dán phần đó:
--   select table_name from information_schema.tables
--    where table_schema = 'public'
--      and table_name in ('khach_hang','muc_ho_so','ho_so_du_an','agent','agent_du_an')
--    order by table_name;
-- Đủ 5 dòng là xong cả ba migration.
-- =====================================================================
