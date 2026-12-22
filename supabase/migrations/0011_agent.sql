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
