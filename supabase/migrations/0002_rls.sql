-- =====================================================================
-- Phân quyền bằng Row Level Security
--
-- Quy tắc nền: chặn ở tầng dữ liệu, không chặn ở tầng giao diện.
-- Ẩn nút trên màn hình chỉ là trang trí — ai cũng gọi thẳng API được.
-- Mọi quyền dưới đây Postgres tự ép, kể cả khi lời gọi đến từ agent.
--
--   quan_tri  — đọc/ghi mọi thứ, can thiệp trực tiếp mọi dự án
--   quan_ly   — đọc/ghi trong dự án mình là thành viên; duyệt đề xuất
--   nhan_vien — đọc dự án mình tham gia; chỉ tạo/sửa việc của CHÍNH MÌNH
--   chi_xem   — chỉ đọc, không ghi bất cứ bảng nào
-- =====================================================================

-- ------------------------------------------------- hàm tra vai trò

-- security definer để đọc được bảng nguoi mà không vướng chính RLS của
-- nó (nếu không sẽ đệ quy vô hạn). search_path khoá cứng để chặn việc
-- chèn schema giả mạo.
create or replace function auth_vai_tro() returns vai_tro
language sql stable security definer set search_path = public as $$
  select vai_tro from nguoi where id = auth.uid();
$$;

create or replace function la_quan_tri() returns boolean
language sql stable as $$
  select auth_vai_tro() = 'quan_tri';
$$;

create or replace function co_quyen_ghi() returns boolean
language sql stable as $$
  select auth_vai_tro() in ('quan_tri', 'quan_ly', 'nhan_vien');
$$;

-- Thành viên của dự án, hoặc quản trị (vào được mọi dự án).
create or replace function o_trong_du_an(p_du_an uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select la_quan_tri() or exists (
    select 1 from thanh_vien_du_an
    where du_an_id = p_du_an and nguoi_id = auth.uid()
  );
$$;

-- Quản lý của dự án: quản trị, hoặc thành viên có cờ la_quan_ly.
create or replace function quan_ly_du_an(p_du_an uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select la_quan_tri() or exists (
    select 1 from thanh_vien_du_an
    where du_an_id = p_du_an and nguoi_id = auth.uid() and la_quan_ly
  );
$$;

-- ------------------------------------------------------------ bật RLS

alter table nguoi            enable row level security;
alter table du_an            enable row level security;
alter table thanh_vien_du_an enable row level security;
alter table dinh_muc_viec    enable row level security;
alter table viec             enable row level security;
alter table phu_thuoc_viec   enable row level security;
alter table yeu_cau_ho_tro   enable row level security;
alter table kpi              enable row level security;
alter table kpi_thuc_te      enable row level security;
alter table ngay_nghi        enable row level security;
alter table phien_chat       enable row level security;
alter table tin_nhan         enable row level security;
alter table de_xuat_lich     enable row level security;
alter table nhat_ky          enable row level security;

-- ---------------------------------------------------------- bảng nguoi

-- Ai cũng xem được danh bạ (để giao việc, nhờ hỗ trợ).
create policy nguoi_doc on nguoi for select using (auth.uid() is not null);

-- Chỉ quản trị đổi được vai trò và quỹ giờ của người khác.
create policy nguoi_ghi_quan_tri on nguoi for all
  using (la_quan_tri()) with check (la_quan_tri());

-- Tự sửa hồ sơ của mình, nhưng KHÔNG tự nâng vai trò hay tự nới quỹ giờ.
create policy nguoi_tu_sua on nguoi for update
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and vai_tro = (select n.vai_tro from nguoi n where n.id = auth.uid())
    and quy_gio_ngay = (select n.quy_gio_ngay from nguoi n where n.id = auth.uid())
  );

-- ---------------------------------------------------------- bảng du_an

create policy du_an_doc on du_an for select using (o_trong_du_an(id));

-- Chỉ quản trị tạo/xoá dự án.
create policy du_an_tao on du_an for insert with check (la_quan_tri());
create policy du_an_xoa on du_an for delete using (la_quan_tri());

-- Quản lý sửa được dự án mình phụ trách; quản trị sửa mọi dự án.
create policy du_an_sua on du_an for update
  using (quan_ly_du_an(id)) with check (quan_ly_du_an(id));

-- ------------------------------------------------- bảng thanh_vien_du_an

create policy tv_doc on thanh_vien_du_an for select using (o_trong_du_an(du_an_id));
create policy tv_ghi on thanh_vien_du_an for all
  using (quan_ly_du_an(du_an_id)) with check (quan_ly_du_an(du_an_id));

-- ----------------------------------------------------- bảng dinh_muc_viec

create policy dm_doc on dinh_muc_viec for select using (auth.uid() is not null);
create policy dm_ghi on dinh_muc_viec for all
  using (la_quan_tri()) with check (la_quan_tri());

-- ----------------------------------------------------------- bảng viec

-- Xem được mọi việc của dự án mình tham gia — đúng yêu cầu "nhân viên
-- xem timeline và kế hoạch dự án".
create policy viec_doc on viec for select
  using (du_an_id is null or o_trong_du_an(du_an_id));

-- Quản trị và quản lý: toàn quyền trong phạm vi dự án của mình.
create policy viec_ghi_quan_ly on viec for all
  using (du_an_id is not null and quan_ly_du_an(du_an_id))
  with check (du_an_id is not null and quan_ly_du_an(du_an_id));

-- Nhân viên: chỉ tạo việc GIAO CHO CHÍNH MÌNH, trong dự án mình tham gia.
create policy viec_nhan_vien_tao on viec for insert
  with check (
    auth_vai_tro() = 'nhan_vien'
    and nguoi_lam_id = auth.uid()
    and (du_an_id is null or o_trong_du_an(du_an_id))
  );

-- Nhân viên sửa được việc của mình, nhưng không đẩy sang người khác.
create policy viec_nhan_vien_sua on viec for update
  using (auth_vai_tro() = 'nhan_vien' and nguoi_lam_id = auth.uid())
  with check (auth_vai_tro() = 'nhan_vien' and nguoi_lam_id = auth.uid());

-- ----------------------------------------------------- bảng phu_thuoc_viec

create policy pt_doc on phu_thuoc_viec for select
  using (exists (select 1 from viec v where v.id = viec_id));
create policy pt_ghi on phu_thuoc_viec for all
  using (exists (select 1 from viec v
                 where v.id = viec_id and v.du_an_id is not null
                   and quan_ly_du_an(v.du_an_id)))
  with check (exists (select 1 from viec v
                      where v.id = viec_id and v.du_an_id is not null
                        and quan_ly_du_an(v.du_an_id)));

-- ----------------------------------------------------- bảng yeu_cau_ho_tro

create policy ht_doc on yeu_cau_ho_tro for select
  using (nguoi_nho_id = auth.uid() or nguoi_duoc_nho_id = auth.uid()
         or la_quan_tri());

-- Chỉ nhờ được khi mình là người đang làm việc đó.
create policy ht_tao on yeu_cau_ho_tro for insert
  with check (
    co_quyen_ghi() and nguoi_nho_id = auth.uid()
    and exists (select 1 from viec v
                where v.id = viec_id and v.nguoi_lam_id = auth.uid())
  );

-- Người được nhờ tự bấm nhận hoặc từ chối. Không ai nhận hộ.
create policy ht_tra_loi on yeu_cau_ho_tro for update
  using (nguoi_duoc_nho_id = auth.uid())
  with check (nguoi_duoc_nho_id = auth.uid());

-- ------------------------------------------------------------ bảng kpi

create policy kpi_doc on kpi for select using (o_trong_du_an(du_an_id));
create policy kpi_ghi on kpi for all
  using (quan_ly_du_an(du_an_id)) with check (quan_ly_du_an(du_an_id));

create policy kpitt_doc on kpi_thuc_te for select
  using (exists (select 1 from kpi k where k.id = kpi_id and o_trong_du_an(k.du_an_id)));
create policy kpitt_ghi on kpi_thuc_te for all
  using (exists (select 1 from kpi k where k.id = kpi_id and quan_ly_du_an(k.du_an_id)))
  with check (exists (select 1 from kpi k where k.id = kpi_id and quan_ly_du_an(k.du_an_id)));

-- ------------------------------------------------------- bảng ngay_nghi

create policy nghi_doc on ngay_nghi for select using (auth.uid() is not null);
-- Tự khai nghỉ của mình; quản trị khai nghỉ toàn công ty và của người khác.
create policy nghi_tu_khai on ngay_nghi for all
  using (nguoi_id = auth.uid() and co_quyen_ghi())
  with check (nguoi_id = auth.uid() and co_quyen_ghi());
create policy nghi_quan_tri on ngay_nghi for all
  using (la_quan_tri()) with check (la_quan_tri());

-- ------------------------------------------------------ chat và tin nhắn

-- Chat là riêng tư: chỉ người mở phiên đọc được. Quản trị đọc được để
-- giám sát, đúng vai trò đã chốt — nhưng không ghi hộ.
create policy chat_doc on phien_chat for select
  using (nguoi_id = auth.uid() or la_quan_tri());
create policy chat_ghi on phien_chat for all
  using (nguoi_id = auth.uid() and co_quyen_ghi())
  with check (nguoi_id = auth.uid() and co_quyen_ghi());

create policy tn_doc on tin_nhan for select
  using (exists (select 1 from phien_chat p where p.id = phien_id
                 and (p.nguoi_id = auth.uid() or la_quan_tri())));
create policy tn_ghi on tin_nhan for insert
  with check (exists (select 1 from phien_chat p where p.id = phien_id
                      and p.nguoi_id = auth.uid()));

-- ------------------------------------------------------ đề xuất lịch

-- Người yêu cầu xem đề xuất của mình. Quản lý và quản trị xem tất cả
-- để duyệt.
create policy dx_doc on de_xuat_lich for select
  using (nguoi_yeu_cau_id = auth.uid()
         or auth_vai_tro() in ('quan_tri', 'quan_ly'));

create policy dx_tao on de_xuat_lich for insert
  with check (co_quyen_ghi() and nguoi_yeu_cau_id = auth.uid());

-- Chỉ quản trị và quản lý duyệt. Nhân viên KHÔNG tự duyệt đề xuất của
-- chính mình — đây là chốt chặn chính của toàn bộ luồng agent.
create policy dx_duyet on de_xuat_lich for update
  using (auth_vai_tro() in ('quan_tri', 'quan_ly'))
  with check (auth_vai_tro() in ('quan_tri', 'quan_ly'));

-- --------------------------------------------------------- nhật ký

-- Chỉ đọc với quản trị và quản lý. Không ai sửa hay xoá được nhật ký:
-- cố tình không có policy cho insert/update/delete, nên RLS chặn hết.
-- Trigger ghi nhật ký chạy security definer nên vẫn ghi được.
create policy nk_doc on nhat_ky for select
  using (auth_vai_tro() in ('quan_tri', 'quan_ly'));
