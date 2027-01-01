-- Phòng ban: nâng agent.nhom từ "nhãn xếp cụm" thành khái niệm thật.
--
-- Chuỗi nối đã có sẵn từ trước, chỉ chưa ai đi hết:
--
--   viec.chuan_ma → chuan_skill.agent_ma → agent.nhom
--
-- Nghĩa là mỗi việc ĐÃ BIẾT agent nào nên làm, và mỗi agent ĐÃ CÓ nhóm. Thứ
-- thiếu chỉ là coi cái nhóm đó là phòng ban, có bảng riêng, sửa được trong
-- app, và gắn vào việc để dashboard lọc theo phòng.
--
-- 0011_agent.sql ghi rõ cột nhom là "để màn hình xếp thành cụm, không phải để
-- phân quyền". Điều đó VẪN ĐÚNG sau migration này: phong_ban cũng không phân
-- quyền. Ai đọc ghi được gì vẫn do vai_tro và RLS quyết định, không do phòng.
-- Phòng chỉ trả lời "việc này thuộc mảng nào", để xếp dashboard và để biết
-- giao cho agent nào.

create table if not exists phong_ban (
  ma        text primary key,
  ten       text not null,
  -- Tên màu Tailwind, để nhãn mỗi phòng một màu trên dashboard. Để chữ chứ
  -- không để mã hex: giao diện đã có bảng màu riêng, nhét hex vào đây là mở
  -- đường cho người dùng chọn màu chữ trắng trên nền trắng.
  mau       text not null default 'zinc',
  mo_ta     text,
  thu_tu    int not null default 100,
  dang_dung boolean not null default true,
  tao_luc   timestamptz not null default now()
);

insert into phong_ban (ma, ten, mau, mo_ta, thu_tu) values
  ('dieu_phoi',  'Điều phối',          'violet', 'Nhận yêu cầu, chia việc, theo tiến độ toàn công ty.', 10),
  ('seo',        'SEO',                'ask',    'Technical, chiến lược, content, entity, offpage, GEO.', 20),
  ('digital',    'Digital Marketing',  'ember',  'Quảng cáo trả phí và nội dung quảng cáo đa kênh.',      30),
  ('san_pham',   'Sản phẩm',           'aqua',   'Nghiên cứu, dựng và cải tiến sản phẩm của công ty.',    40),
  ('kinh_doanh', 'Kinh doanh',         'amber',  'Tìm khách, tư vấn, chốt hợp đồng, chăm sóc sau bán.',   50),
  ('noi_bo',     'Nội bộ',             'zinc',   'Đối soát, QC phần mềm, phản biện, dựng skill.',         60)
on conflict (ma) do nothing;

-- --------------------------------------------------------------- agent

alter table agent add column if not exists phong_ban_ma text references phong_ban(ma);

-- Chuyển 20 agent sẵn có sang phòng tương ứng. Hai phòng Sản phẩm và Kinh
-- doanh cố ý để rỗng: chưa có agent nào cho chúng, và bịa ra một cái agent
-- "Kinh doanh" rỗng ruột thì dashboard trông như có việc mà thực ra không.
update agent set phong_ban_ma = case nhom
  when 'seo'       then 'seo'
  when 'ads'       then 'digital'
  when 'dieu_phoi' then 'dieu_phoi'
  when 'noi_bo'    then 'noi_bo'
  else 'noi_bo'
end
where phong_ban_ma is null;

create index if not exists agent_phong_idx on agent(phong_ban_ma) where phong_ban_ma is not null;

-- Cột nhom CỐ Ý GIỮ LẠI ở đợt này. Vài màn cũ còn đọc nó; gỡ ngay bây giờ là
-- vỡ giao diện để đổi một cái tên. Gỡ ở đợt sau, khi mọi chỗ đã sang
-- phong_ban_ma.

-- --------------------------------------------------------------- viec

alter table viec add column if not exists phong_ban_ma text references phong_ban(ma);

create index if not exists viec_phong_idx on viec(phong_ban_ma) where phong_ban_ma is not null;

/**
 * Phòng của một việc, suy từ bước chuẩn của nó. Null khi việc chưa gắn bước,
 * hoặc bước chưa khai agent — KHÔNG đoán bừa một phòng.
 */
create or replace function phong_tu_chuan(p_chuan_ma text) returns text
  language sql stable as $$
  select a.phong_ban_ma
    from chuan_skill c join agent a on a.ma = c.agent_ma
   where c.ma = p_chuan_ma
$$;

/**
 * Điền phòng cho việc mới, hoặc khi việc được gắn bước chuẩn khác.
 *
 * CHỈ ĐIỀN KHI ĐANG RỖNG. Người xếp tay một việc vào phòng khác thì phải giữ
 * nguyên lựa chọn đó — một việc "viết bài cho chiến dịch quảng cáo" có thể
 * gắn bước chuẩn của SEO nhưng thuộc về Digital Marketing, và người biết rõ
 * hơn cái bảng tra.
 */
create or replace function dien_phong_cho_viec() returns trigger
  language plpgsql as $$
begin
  if new.phong_ban_ma is null and new.chuan_ma is not null then
    new.phong_ban_ma := public.phong_tu_chuan(new.chuan_ma);
  end if;
  return new;
end $$;

drop trigger if exists viec_dien_phong on viec;
create trigger viec_dien_phong
  before insert or update of chuan_ma on viec
  for each row execute function dien_phong_cho_viec();

-- Điền cho các việc đã có sẵn.
update viec set phong_ban_ma = public.phong_tu_chuan(chuan_ma)
 where phong_ban_ma is null and chuan_ma is not null;

-- --------------------------------------------------------------- RLS

alter table phong_ban enable row level security;

-- Ai đăng nhập cũng đọc được: nhãn phòng hiện khắp nơi trên giao diện, giấu
-- đi thì màn nào cũng trống một mảng.
drop policy if exists pb_doc on phong_ban;
create policy pb_doc on phong_ban for select
  using (auth.uid() is not null);

-- Chỉ quản trị sửa. Mở phòng mới hay ẩn một phòng là đổi cách cả công ty nhìn
-- việc, không phải thao tác hằng ngày.
drop policy if exists pb_ghi_quan_tri on phong_ban;
create policy pb_ghi_quan_tri on phong_ban for all
  using (la_quan_tri()) with check (la_quan_tri());

-- ghi_nhat_ky() giả định MỌI bảng có cột id kiểu uuid:
--
--     v_id := new.id;
--
-- phong_ban khoá chính là `ma` kiểu text, nên câu đó ném
-- 'record "new" has no field "id"' và CHẶN LUÔN mọi lệnh ghi của quản trị.
-- Đo được bằng phép thử RLS: quản lý và nhân viên bị RLS chặn đúng như mong
-- đợi, còn quản trị thì chết vì trigger — tức là bảng mới không ai ghi được.
--
-- Sửa ở hàm dùng chung chứ không bỏ ghi nhật ký cho phong_ban: đây là bảng
-- đổi cách cả công ty nhìn việc, mất dấu vết ở đây là mất đúng chỗ cần.
-- Đọc id qua jsonb nên bảng không có cột đó chỉ ghi null, không ném lỗi;
-- `truoc`/`sau` vẫn mang nguyên `ma`, nên không mất thông tin gì.
create or replace function ghi_nhat_ky() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_truoc jsonb;
  v_sau jsonb;
begin
  if tg_op = 'DELETE' then
    v_truoc := to_jsonb(old); v_sau := null;
  elsif tg_op = 'UPDATE' then
    v_truoc := to_jsonb(old); v_sau := to_jsonb(new);
    if v_truoc - 'sua_luc' = v_sau - 'sua_luc' then
      return new;
    end if;
  else
    v_truoc := null; v_sau := to_jsonb(new);
  end if;

  -- Null khi bảng không có cột id, hoặc id không phải uuid.
  begin
    v_id := (coalesce(v_sau, v_truoc) ->> 'id')::uuid;
  exception when others then
    v_id := null;
  end;

  insert into nhat_ky (bang, ban_ghi_id, hanh_dong, nguoi_id, boi_agent, truoc, sau)
  values (
    tg_table_name, v_id, tg_op,
    auth.uid(),
    coalesce(current_setting('app.boi_agent', true) = 'true', false),
    v_truoc, v_sau
  );

  if tg_op = 'DELETE' then return old; else return new; end if;
end $$;

drop trigger if exists phong_ban_nhat_ky on phong_ban;
create trigger phong_ban_nhat_ky
  after insert or update or delete on phong_ban
  for each row execute function ghi_nhat_ky();
