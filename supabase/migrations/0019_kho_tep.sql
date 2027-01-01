-- Kho tệp theo phòng ban.
--
-- Phòng nào tải tệp lên thì chỉ phòng đó thấy. Quản trị thấy hết.
--
-- Chốt chặn nằm ở HAI lớp, cố ý:
--   1. Bảng tep — RLS lọc theo phòng của người đăng nhập.
--   2. storage.objects — RLS trên chính kho tệp, xem 0019b-kho-tep-storage.sql.
--
-- Hai lớp vì chúng hỏng theo kiểu khác nhau. Nếu chỉ chặn ở bảng tep, ai đoán
-- đúng đường dẫn là tải được tệp phòng khác mà không cần bảng. Nếu chỉ chặn ở
-- storage, màn hình vẫn liệt kê tên tệp của phòng khác — lộ tên khách hàng,
-- tên dự án, dù không mở được nội dung.

-- ------------------------------------------------------- người thuộc phòng nào

-- Trước migration này, phòng ban chỉ gắn vào agent và việc, KHÔNG gắn vào
-- người. Mà "chỉ phòng đó thấy" thì phải biết người đăng nhập thuộc phòng nào.
alter table nguoi add column if not exists phong_ban_ma text references phong_ban(ma);

comment on column nguoi.phong_ban_ma is
  'Phòng ban chính của người này. Null nghĩa là chưa xếp phòng: người đó '
  'KHÔNG thấy tệp của phòng nào cả, trừ khi là quản trị.';

create index if not exists nguoi_phong_idx on nguoi (phong_ban_ma);

/**
 * Phòng của người đang đăng nhập.
 *
 * security definer để câu truy vấn trong hàm không phải đi qua RLS của bảng
 * nguoi. Hôm nay chính sách nguoi_doc cho mọi người đăng nhập đọc cả bảng nên
 * không đi qua cũng không sao, nhưng chính sách đó đáng lẽ phải siết lại, và
 * khi siết thì hàm này không được gãy theo.
 */
create or replace function phong_cua_toi() returns text
  language sql stable security definer set search_path = public as $$
  select phong_ban_ma from nguoi where id = auth.uid()
$$;

-- ------------------------------------------------------------------- bảng tệp

create table if not exists tep (
  id uuid primary key default gen_random_uuid(),

  ten text not null,
  -- Đường dẫn trong kho, LUÔN bắt đầu bằng mã phòng: 'seo/<uuid>-bao-cao.xlsx'.
  -- Chính sách RLS trên storage.objects đọc đoạn đầu này để biết tệp của phòng
  -- nào, nên ĐỪNG đổi quy ước mà không sửa cả chính sách đó.
  duong_dan text not null unique,

  phong_ban_ma text not null references phong_ban(ma),
  du_an_id uuid references du_an(id) on delete set null,
  -- Gắn vào một việc thì agent đọc tệp này khi chạy việc đó.
  viec_id uuid references viec(id) on delete set null,

  co_chu bigint not null default 0,
  loai text,

  -- Nội dung đã rút thành chữ, để agent đọc mà không phải tải tệp về.
  -- Null nghĩa là chưa rút được (PDF, Word, ảnh) — agent sẽ nói thẳng là không
  -- đọc được chứ không đoán bừa.
  chu text,
  doc_duoc boolean not null default false,

  -- CSDL tự điền, không để ứng dụng truyền vào. Đo thấy: nếu ứng dụng quên
  -- truyền thì cột null, và chính sách xoá "nguoi_tai_id = auth.uid()" so với
  -- null ra null — người tải lên mất quyền xoá tệp của chính mình mà không
  -- báo lỗi gì. Để mặc định ở đây thì không quên được, và cũng không khai man
  -- được thành người khác (xem chính sách tep_them).
  nguoi_tai_id uuid references nguoi(id) default auth.uid(),
  tao_luc timestamptz not null default now()
);

create index if not exists tep_phong_idx on tep (phong_ban_ma, tao_luc desc);
create index if not exists tep_viec_idx on tep (viec_id) where viec_id is not null;
create index if not exists tep_du_an_idx on tep (du_an_id) where du_an_id is not null;

alter table tep enable row level security;

-- Đọc: quản trị thấy hết, còn lại chỉ thấy tệp phòng mình.
-- Người chưa xếp phòng (phong_cua_toi() null) không thấy gì — so sánh với null
-- ra null, mà null không phải true, nên RLS chặn. Đó là điều mong muốn: chưa
-- xếp phòng thì chưa được xem tệp của ai.
drop policy if exists tep_doc on tep;
create policy tep_doc on tep for select
  using (la_quan_tri() or phong_ban_ma = phong_cua_toi());

-- Tải lên: phải đúng phòng mình và phải có quyền ghi (chi_xem không tải được).
-- Quản trị tải lên cho phòng nào cũng được.
drop policy if exists tep_them on tep;
create policy tep_them on tep for insert
  with check (
    (la_quan_tri() or (co_quyen_ghi() and phong_ban_ma = phong_cua_toi()))
    -- Không khai man người tải lên. Quản trị cũng vậy: người tải là người
    -- bấm nút, nhật ký mới đúng.
    and (nguoi_tai_id is null or nguoi_tai_id = auth.uid())
  );

-- Sửa: cùng điều kiện, và không được chuyển tệp sang phòng khác trừ quản trị.
drop policy if exists tep_sua on tep;
create policy tep_sua on tep for update
  using (la_quan_tri() or (co_quyen_ghi() and phong_ban_ma = phong_cua_toi()))
  with check (la_quan_tri() or phong_ban_ma = phong_cua_toi());

-- Xoá: người tải lên, quản lý, hoặc quản trị. Nhân viên không xoá được tệp
-- của người khác — tệp là tài sản chung của phòng, xoá nhầm thì mất hẳn.
drop policy if exists tep_xoa on tep;
create policy tep_xoa on tep for delete
  using (
    la_quan_tri()
    or (phong_ban_ma = phong_cua_toi()
        and (nguoi_tai_id = auth.uid() or auth_vai_tro() = 'quan_ly'))
  );

drop trigger if exists tep_nhat_ky on tep;
create trigger tep_nhat_ky after insert or update or delete on tep
  for each row execute function ghi_nhat_ky();
