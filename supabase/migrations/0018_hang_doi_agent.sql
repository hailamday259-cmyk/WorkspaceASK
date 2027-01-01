-- Hàng đợi tự giao việc cho agent.
--
-- CỬA AN TOÀN LÀ DANH SÁCH TRẮNG, KHÔNG PHẢI DANH SÁCH ĐEN.
--
-- chuan_skill.tu_chay_duoc mặc định FALSE. Chỉ bước chuẩn được đánh dấu mới
-- tự chạy; mọi bước khác vào hàng đợi ở trạng thái 'can_duyet' và nằm đó chờ
-- người bấm.
--
-- Cách nhanh hơn là chặn một danh sách đen các bước nguy hiểm. Không làm vậy
-- vì mỗi skill mới thêm vào sau này sẽ TỰ ĐỘNG được chạy — rủi ro lớn dần mà
-- không ai từng quyết định điều đó. Danh sách trắng thì mở từng cái một, có
-- chủ ý, và một skill mới chỉ nằm im cho tới khi ai đó bật nó.

alter table chuan_skill
  add column if not exists tu_chay_duoc boolean not null default false;

comment on column chuan_skill.tu_chay_duoc is
  'Cho phép hàng đợi tự chạy bước này mà không cần người duyệt. Mặc định false.';

create table if not exists hang_doi_agent (
  id uuid primary key default gen_random_uuid(),
  viec_id uuid not null references viec(id) on delete cascade,
  agent_ma text not null references agent(ma),
  phong_ban_ma text references phong_ban(ma),
  trang_thai text not null default 'cho'
    check (trang_thai in ('cho', 'can_duyet', 'dang_chay', 'xong', 'hong')),
  lan_thu int not null default 0,
  loi text,
  ket_qua_id uuid references ket_qua_model(id) on delete set null,
  tao_luc timestamptz not null default now(),
  chay_luc timestamptz,
  xong_luc timestamptz,
  -- Một việc chỉ vào hàng đợi một lần. Không có ràng buộc này thì mỗi lượt
  -- cron lại xếp thêm một bản của cùng một việc, và hàng đợi phình ra trong
  -- khi việc thì chạy nhiều lần, tốn token nhiều lần.
  unique (viec_id)
);

create index if not exists hang_doi_cho_idx
  on hang_doi_agent (trang_thai, tao_luc) where trang_thai in ('cho', 'can_duyet');
create index if not exists hang_doi_phong_idx on hang_doi_agent (phong_ban_ma);

-- --------------------------------------------------------------- RLS

alter table hang_doi_agent enable row level security;

-- Ai đăng nhập cũng xem được hàng đợi: đây là bảng theo dõi, giấu đi thì
-- không ai biết việc của mình đang nằm ở đâu.
drop policy if exists hd_doc on hang_doi_agent;
create policy hd_doc on hang_doi_agent for select
  using (auth.uid() is not null);

-- Duyệt, xếp lại, xoá khỏi hàng đợi: quản trị và quản lý. Cố ý KHÔNG dùng
-- co_quyen_ghi() có sẵn: hàm đó gồm cả nhan_vien, mà duyệt ở đây nghĩa là
-- tiêu token của công ty. Nhân viên KHÔNG
-- được tự duyệt việc của mình cho AI chạy — duyệt ở đây nghĩa là tiêu token
-- của công ty mà không ai xem lại.
drop policy if exists hd_ghi on hang_doi_agent;
create policy hd_ghi on hang_doi_agent for all
  using (auth_vai_tro() in ('quan_tri', 'quan_ly'))
  with check (auth_vai_tro() in ('quan_tri', 'quan_ly'));

-- Bật/tắt cờ tự chạy của một bước chuẩn: CHỈ quản trị. Đây là cái cửa an
-- toàn, nên nó phải hẹp hơn cả quyền duyệt từng việc.
--
-- chuan_skill đã có policy ghi sẵn từ migration trước; ở đây chỉ ghi lại ý
-- định để người đọc sau biết vì sao không nới ra cho quản lý.

drop trigger if exists hang_doi_nhat_ky on hang_doi_agent;
create trigger hang_doi_nhat_ky
  after insert or update or delete on hang_doi_agent
  for each row execute function ghi_nhat_ky();

-- --------------------------------------------------------------- hàm xếp

/**
 * Xếp các việc đủ điều kiện vào hàng đợi, trả về số việc vừa xếp.
 *
 * Viết bằng SQL chứ không để hàm Edge tự dò, vì ba lý do: nó chạy trong một
 * giao dịch nên không có chuyện hai lượt cron xếp trùng; nó kiểm được bằng
 * psql mà không cần dựng Deno; và ràng buộc unique(viec_id) lo phần chống
 * trùng thay vì phải viết tay.
 *
 * Trạng thái việc mới trong hệ thống này là 'chua_lam', KHÔNG phải 'moi'.
 */
create or replace function xep_viec_vao_hang_doi() returns int
  language plpgsql security definer set search_path = public as $$
declare
  so int;
begin
  insert into hang_doi_agent (viec_id, agent_ma, phong_ban_ma, trang_thai)
  select v.id, c.agent_ma, a.phong_ban_ma,
         case when c.tu_chay_duoc then 'cho' else 'can_duyet' end
    from viec v
    join chuan_skill c on c.ma = v.chuan_ma and c.dang_dung
    join agent a on a.ma = c.agent_ma and a.dang_dung
   where v.trang_thai = 'chua_lam'
     and not exists (select 1 from hang_doi_agent h where h.viec_id = v.id)
  on conflict (viec_id) do nothing;
  get diagnostics so = row_count;
  return so;
end $$;

/**
 * Hạn mức còn lại của nhà cung cấp đang dùng, theo bản ghi mới nhất.
 *
 * han_muc_ai là NHẬT KÝ những gì nhà cung cấp báo về qua header, không phải
 * ngân sách do app đặt ra. Nên "còn hạn mức" ở đây nghĩa là lần gọi gần nhất
 * nhà cung cấp còn báo là còn lượt — chứ app không tự cấp phát.
 *
 * Chưa có bản ghi nào thì coi là CÒN: phòng mới dựng chưa gọi lần nào mà
 * chặn luôn thì hàng đợi không bao giờ chạy được lượt đầu.
 */
create or replace function con_han_muc() returns boolean
  language sql stable as $$
  select coalesce(
    (select con_luot > 0 from han_muc_ai order by luc desc limit 1),
    true)
$$;

-- --------------------------------------------------------------- chốt cờ

-- Đo được chứ không phải suy đoán: chuan_skill đã có policy ghi cho cả quản
-- lý, nên trước khi có trigger này một tài khoản quản lý chạy được
--
--     update chuan_skill set tu_chay_duoc = true where tu_chay_duoc = false;
--
-- và nhận về UPDATE 13 — tức là mở toang cửa an toàn cho toàn bộ kho skill
-- bằng một câu lệnh. Bình luận "chỉ quản trị" ở trên không chặn được gì.
--
-- Policy cấp bảng không tách được theo cột, nên chốt bằng trigger: mọi thay
-- đổi khác trên chuan_skill vẫn như cũ, riêng cột này thì chỉ quản trị.
create or replace function chot_co_tu_chay() returns trigger
  language plpgsql security definer set search_path = public as $$
begin
  if new.tu_chay_duoc is distinct from old.tu_chay_duoc and not la_quan_tri() then
    raise exception
      'Chỉ quản trị mới bật tắt được cờ tự chạy của bước chuẩn.'
      using errcode = '42501';
  end if;
  return new;
end $$;

drop trigger if exists chuan_skill_chot_co on chuan_skill;
create trigger chuan_skill_chot_co
  before update of tu_chay_duoc on chuan_skill
  for each row execute function chot_co_tu_chay();

-- --------------------------------------------------------------- tên miền

-- Phát sinh khi dựng hàng đợi, không có trong kế hoạch ban đầu: bảng du_an
-- KHÔNG có cột tên miền nào. Lâu nay người dùng gõ tay tên miền mỗi lần bấm
-- "Giao cho AI" (ô nhập trong NutChayAI.tsx), nên chẳng ai để ý là dữ liệu
-- đó không được lưu ở đâu cả.
--
-- Hàng đợi tự chạy thì không có ai để gõ. Không có cột này thì mọi việc đều
-- hỏng với lý do "chưa khai tên miền" và tính năng tự chạy là vô dụng.
alter table du_an add column if not exists ten_mien text;

comment on column du_an.ten_mien is
  'Tên miền chính của dự án, ví dụ vi-du.vn. Hàng đợi tự chạy cần nó để biết '
  'đang làm cho site nào; người bấm tay thì vẫn gõ được từng lượt.';
