/**
 * Giao việc liên phòng: ai giao, giao cho phòng nào, và ai được phép giao.
 *
 * Trước migration này, việc chỉ có MỘT cột phòng — `viec.phong_ban_ma`, tức
 * phòng nhận. Nhìn vào một việc không biết nó từ đâu tới, nên không dựng được
 * bức tranh «phòng nào đang đẩy việc sang phòng nào». Thêm `phong_giao_ma` để
 * giữ đầu còn lại của mũi tên.
 *
 * Ba thay đổi, theo thứ tự quan trọng:
 *
 * 1. LUẬT CHẶN (RLS). Chỉ quản lý trở lên mới giao việc sang phòng khác.
 *    Nhân viên tạo việc thì việc ở lại phòng của chính họ. Đây là phần phải
 *    nằm ở Postgres chứ không ở giao diện: ẩn cái dropdown đi chỉ ngăn được
 *    người dùng bình thường, ai mở DevTools vẫn gọi thẳng PostgREST được.
 *    Mã nguồn đã ghi rõ `quyen()` bên giao diện là «để ẩn nút, KHÔNG phải để
 *    chặn» — migration này giữ đúng lời đó.
 *
 * 2. DỰ PHÒNG THEO NGƯỜI TẠO. Hôm nay việc không khớp skill nào thì
 *    `chuan_ma` rỗng, trigger không có gì để tra, và việc rơi vào «không
 *    phòng» — không hiện trên dashboard phòng nào, coi như mất tích. Đo trên
 *    bộ ca thật: 6 trên 8 câu đời thường không khớp skill nào. Nên khi không
 *    tra được thì lấy phòng của người tạo, còn hơn để trống.
 *
 * 3. TRƯỞNG PHÒNG. Chưa từng có khái niệm này trong lược đồ. Cần nó để lệnh
 *    `@người` trong chat biết gọi ai, và để dashboard biết việc kẹt thì báo ai.
 */

-- ------------------------------------------------------------- trưởng phòng

alter table phong_ban
  add column if not exists truong_phong_id uuid references nguoi(id) on delete set null;

comment on column phong_ban.truong_phong_id is
  'Người phụ trách phòng. Lệnh @ trong chat liệt kê những người này. '
  'on delete set null: người nghỉ việc thì phòng mất trưởng, không mất phòng.';

-- Mỗi người chỉ làm trưởng một phòng. Không phải luật trời, nhưng để mở thì
-- «@ ai» và «báo ai khi việc kẹt» thành nhập nhằng ngay ở phòng thứ hai.
create unique index if not exists phong_ban_mot_truong_mot_nguoi
  on phong_ban (truong_phong_id) where truong_phong_id is not null;

-- ------------------------------------------------------------- phòng giao

alter table viec
  add column if not exists phong_giao_ma text references phong_ban(ma);

comment on column viec.phong_giao_ma is
  'Phòng của người giao việc, tại lúc giao. phong_ban_ma là phòng NHẬN. '
  'Hai cột khác nhau nghĩa là việc liên phòng; bằng nhau hoặc rỗng là việc '
  'nội bộ một phòng.';

create index if not exists viec_phong_giao on viec (phong_giao_ma)
  where phong_giao_ma is not null;

-- --------------------------------------------- điền phòng cho việc mới

/**
 * Điền phòng nhận và phòng giao khi việc được tạo.
 *
 * Thứ tự tra phòng NHẬN, dừng ở cái đầu tiên có giá trị:
 *
 *   1. Người gọi đã ghi sẵn `phong_ban_ma` — giữ nguyên, không đụng. Người
 *      xếp tay biết rõ hơn mọi bảng tra: một việc «viết bài cho chiến dịch
 *      quảng cáo» có thể gắn bước chuẩn SEO nhưng thuộc Digital Marketing.
 *   2. Tra qua bước chuẩn: chuan_ma → chuan_skill.agent_ma → agent.phong_ban_ma.
 *   3. Phòng của người tạo việc.
 *
 * Bước 3 là phần mới. Nó không đoán giỏi hơn bước 2, nhưng nó đúng thường
 * xuyên hơn «không phòng» — và một việc không phòng thì không ai nhìn thấy.
 *
 * Phòng GIAO luôn là phòng của người tạo, điền khi đang rỗng. Ghi cả khi
 * trùng phòng nhận: thiếu nó thì không phân biệt được «việc nội bộ» với
 * «việc chưa biết ai giao».
 */
create or replace function dien_phong_cho_viec() returns trigger
  language plpgsql security definer set search_path = public as $$
declare
  phong_nguoi_tao text;
begin
  select phong_ban_ma into phong_nguoi_tao
    from nguoi where id = coalesce(new.nguoi_tao_id, auth.uid());

  if new.phong_ban_ma is null then
    new.phong_ban_ma := coalesce(
      case when new.chuan_ma is not null
           then public.phong_tu_chuan(new.chuan_ma) end,
      phong_nguoi_tao);
  end if;

  if new.phong_giao_ma is null then
    new.phong_giao_ma := phong_nguoi_tao;
  end if;

  return new;
end $$;

-- Trigger cũ chỉ chạy khi chuan_ma đổi. Giờ phải chạy cho mọi việc mới, vì
-- nhánh dự phòng không liên quan gì tới chuan_ma.
drop trigger if exists viec_dien_phong on viec;
create trigger viec_dien_phong
  before insert or update of chuan_ma, nguoi_tao_id on viec
  for each row execute function dien_phong_cho_viec();

-- Vá các việc cũ đang không có phòng: lấy phòng người tạo.
update viec v set phong_ban_ma = n.phong_ban_ma
  from nguoi n
 where v.nguoi_tao_id = n.id
   and v.phong_ban_ma is null
   and n.phong_ban_ma is not null;

-- ----------------------------------------------------------- luật chặn

/**
 * Người gọi có được giao việc sang phòng này không.
 *
 * Quản trị và quản lý: được, sang phòng nào cũng được — đó chính là việc của
 * họ. Nhân viên: chỉ phòng của mình. Rỗng cũng cho qua, vì trigger ở trên
 * điền sau khi luật này đã chạy với giá trị người gọi gửi lên.
 */
create or replace function duoc_giao_sang_phong(p_phong text) returns boolean
  language sql stable as $$
  select p_phong is null
      or auth_vai_tro() in ('quan_tri', 'quan_ly')
      or p_phong = phong_cua_toi();
$$;

comment on function duoc_giao_sang_phong(text) is
  'Chặn nhân viên đẩy việc sang phòng khác. Phải ở đây chứ không ở giao diện: '
  'ẩn dropdown chỉ ngăn người dùng bình thường, không ngăn ai gọi thẳng API.';

-- Thay chính sách insert của nhân viên: thêm đúng một vế phòng ban, giữ
-- nguyên hai vế cũ.
drop policy if exists viec_nhan_vien_tao on viec;
create policy viec_nhan_vien_tao on viec for insert
  with check (
    auth_vai_tro() = 'nhan_vien'
    and nguoi_lam_id = auth.uid()
    and (du_an_id is null or o_trong_du_an(du_an_id))
    and duoc_giao_sang_phong(phong_ban_ma)
  );

-- Và chặn cả đường sửa: tạo đúng phòng rồi đổi sang phòng khác thì cũng là
-- giao liên phòng. Bỏ sót vế này là để ngỏ một cửa sau.
drop policy if exists viec_nhan_vien_sua on viec;
create policy viec_nhan_vien_sua on viec for update
  using (auth_vai_tro() = 'nhan_vien' and nguoi_lam_id = auth.uid())
  with check (
    auth_vai_tro() = 'nhan_vien'
    and nguoi_lam_id = auth.uid()
    and duoc_giao_sang_phong(phong_ban_ma)
  );
