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
