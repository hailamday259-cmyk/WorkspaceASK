-- Kiểm thử RLS: mỗi vai trò làm gì được và bị chặn ở đâu.
\set ON_ERROR_STOP on
\pset pager off

-- ---- dữ liệu thử -----------------------------------------------------
insert into nguoi (id, email, ho_ten, vai_tro) values
  ('11111111-1111-1111-1111-111111111111','qt@ask.vn','Quản Trị','quan_tri'),
  ('22222222-2222-2222-2222-222222222222','ql@ask.vn','Quản Lý','quan_ly'),
  ('33333333-3333-3333-3333-333333333333','nv@ask.vn','Nhân Viên','nhan_vien'),
  ('44444444-4444-4444-4444-444444444444','nv2@ask.vn','Nhân Viên 2','nhan_vien'),
  ('55555555-5555-5555-5555-555555555555','cx@ask.vn','Chỉ Xem','chi_xem');

insert into du_an (id, ma, ten) values
  ('aaaaaaaa-0000-0000-0000-000000000001','DAB','Dự án B'),
  ('aaaaaaaa-0000-0000-0000-000000000002','DAA','Dự án A');

insert into thanh_vien_du_an (du_an_id, nguoi_id, la_quan_ly) values
  ('aaaaaaaa-0000-0000-0000-000000000001','22222222-2222-2222-2222-222222222222', true),
  ('aaaaaaaa-0000-0000-0000-000000000001','33333333-3333-3333-3333-333333333333', false),
  ('aaaaaaaa-0000-0000-0000-000000000001','55555555-5555-5555-5555-555555555555', false),
  ('aaaaaaaa-0000-0000-0000-000000000002','44444444-4444-4444-4444-444444444444', false);

insert into viec (id, ten, du_an_id, nguoi_lam_id) values
  ('bbbbbbbb-0000-0000-0000-000000000001','Audit technical',
   'aaaaaaaa-0000-0000-0000-000000000001','33333333-3333-3333-3333-333333333333');

grant usage on schema public to authenticated;
grant all on all tables in schema public to authenticated;
grant all on all sequences in schema public to authenticated;

-- ---- hàm phụ trợ: chạy 1 câu lệnh dưới danh nghĩa 1 người -------------
create or replace function thu(p_uid text, p_sql text) returns text
language plpgsql as $$
declare n int;
begin
  perform set_config('request.jwt.claim.sub', p_uid, true);
  execute p_sql;
  get diagnostics n = row_count;
  return 'OK(' || n || ')';
exception when others then
  return 'CHAN: ' || replace(split_part(sqlerrm, E'\n', 1), 'new row violates row-level security policy for table ', 'RLS ');
end $$;

-- =============== các phép thử =========================================
set role authenticated;

select '--- ĐỌC: ai thấy mấy dự án ---' as muc;
select 'quan_tri  thấy du_an' as phep,
  (select count(*) from (select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',true)) s,
   du_an) as so_dong, '2 (toàn công ty)' as mong_doi;
select 'quan_ly   thấy du_an' as phep,
  (select count(*) from (select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',true)) s,
   du_an) as so_dong, '1 (chỉ Dự án B)' as mong_doi;
select 'nhan_vien thấy du_an' as phep,
  (select count(*) from (select set_config('request.jwt.claim.sub','33333333-3333-3333-3333-333333333333',true)) s,
   du_an) as so_dong, '1 (chỉ Dự án B)' as mong_doi;
select 'nv2 dự án khác thấy' as phep,
  (select count(*) from (select set_config('request.jwt.claim.sub','44444444-4444-4444-4444-444444444444',true)) s,
   du_an) as so_dong, '1 (chỉ Dự án A)' as mong_doi;

select '--- GHI: nhân viên ---' as muc;
select 'nv tạo việc CHO MÌNH' as phep, thu('33333333-3333-3333-3333-333333333333',
  $q$insert into viec (ten, du_an_id, nguoi_lam_id)
     values ('Việc tự giao','aaaaaaaa-0000-0000-0000-000000000001','33333333-3333-3333-3333-333333333333')$q$) as ket_qua,
  'OK' as mong_doi;
select 'nv giao việc CHO NGƯỜI KHÁC' as phep, thu('33333333-3333-3333-3333-333333333333',
  $q$insert into viec (ten, du_an_id, nguoi_lam_id)
     values ('Ép người khác','aaaaaaaa-0000-0000-0000-000000000001','44444444-4444-4444-4444-444444444444')$q$) as ket_qua,
  'CHAN' as mong_doi;
select 'nv tạo việc dự án KHÔNG THAM GIA' as phep, thu('33333333-3333-3333-3333-333333333333',
  $q$insert into viec (ten, du_an_id, nguoi_lam_id)
     values ('Chen ngang','aaaaaaaa-0000-0000-0000-000000000002','33333333-3333-3333-3333-333333333333')$q$) as ket_qua,
  'CHAN' as mong_doi;
select 'nv đẩy việc mình SANG người khác' as phep, thu('33333333-3333-3333-3333-333333333333',
  $q$update viec set nguoi_lam_id='44444444-4444-4444-4444-444444444444'
     where id='bbbbbbbb-0000-0000-0000-000000000001'$q$) as ket_qua,
  'CHAN hoặc OK(0)' as mong_doi;

select '--- GHI: tự nâng quyền ---' as muc;
select 'nv tự nâng lên quan_tri' as phep, thu('33333333-3333-3333-3333-333333333333',
  $q$update nguoi set vai_tro='quan_tri' where id='33333333-3333-3333-3333-333333333333'$q$) as ket_qua,
  'CHAN' as mong_doi;
select 'nv tự nới quỹ giờ' as phep, thu('33333333-3333-3333-3333-333333333333',
  $q$update nguoi set quy_gio_ngay=20 where id='33333333-3333-3333-3333-333333333333'$q$) as ket_qua,
  'CHAN' as mong_doi;
select 'nv đổi họ tên của mình' as phep, thu('33333333-3333-3333-3333-333333333333',
  $q$update nguoi set ho_ten='Tên Mới' where id='33333333-3333-3333-3333-333333333333'$q$) as ket_qua,
  'OK' as mong_doi;

select '--- GHI: chỉ xem ---' as muc;
select 'chi_xem tạo việc' as phep, thu('55555555-5555-5555-5555-555555555555',
  $q$insert into viec (ten, du_an_id, nguoi_lam_id)
     values ('Không được','aaaaaaaa-0000-0000-0000-000000000001','55555555-5555-5555-5555-555555555555')$q$) as ket_qua,
  'CHAN' as mong_doi;
select 'chi_xem sửa việc' as phep, thu('55555555-5555-5555-5555-555555555555',
  $q$update viec set ten='Sửa trộm' where id='bbbbbbbb-0000-0000-0000-000000000001'$q$) as ket_qua,
  'CHAN hoặc OK(0)' as mong_doi;

select '--- GHI: quản lý và quản trị ---' as muc;
select 'ql giao việc cho nv trong dự án' as phep, thu('22222222-2222-2222-2222-222222222222',
  $q$insert into viec (ten, du_an_id, nguoi_lam_id)
     values ('QL giao','aaaaaaaa-0000-0000-0000-000000000001','33333333-3333-3333-3333-333333333333')$q$) as ket_qua,
  'OK' as mong_doi;
select 'ql can thiệp dự án KHÔNG phụ trách' as phep, thu('22222222-2222-2222-2222-222222222222',
  $q$insert into viec (ten, du_an_id, nguoi_lam_id)
     values ('Lấn sân','aaaaaaaa-0000-0000-0000-000000000002','44444444-4444-4444-4444-444444444444')$q$) as ket_qua,
  'CHAN' as mong_doi;
select 'qt can thiệp MỌI dự án' as phep, thu('11111111-1111-1111-1111-111111111111',
  $q$insert into viec (ten, du_an_id, nguoi_lam_id)
     values ('QT can thiệp','aaaaaaaa-0000-0000-0000-000000000002','44444444-4444-4444-4444-444444444444')$q$) as ket_qua,
  'OK' as mong_doi;

select '--- DUYỆT ĐỀ XUẤT CỦA AGENT ---' as muc;
select 'nv tạo đề xuất' as phep, thu('33333333-3333-3333-3333-333333333333',
  $q$insert into de_xuat_lich (id, nguoi_yeu_cau_id, tom_tat, viec_de_xuat)
     values ('cccccccc-0000-0000-0000-000000000001','33333333-3333-3333-3333-333333333333','Kế hoạch tuần','[]'::jsonb)$q$) as ket_qua,
  'OK' as mong_doi;
select 'nv TỰ DUYỆT đề xuất của mình' as phep, thu('33333333-3333-3333-3333-333333333333',
  $q$update de_xuat_lich set trang_thai='da_duyet'
     where id='cccccccc-0000-0000-0000-000000000001'$q$) as ket_qua,
  'CHAN hoặc OK(0)' as mong_doi;
select 'ql duyệt đề xuất' as phep, thu('22222222-2222-2222-2222-222222222222',
  $q$update de_xuat_lich set trang_thai='da_duyet'
     where id='cccccccc-0000-0000-0000-000000000001'$q$) as ket_qua,
  'OK(1)' as mong_doi;

select '--- NHỜ HỖ TRỢ ---' as muc;
select 'nv nhờ nv2 hỗ trợ việc CỦA MÌNH' as phep, thu('33333333-3333-3333-3333-333333333333',
  $q$insert into yeu_cau_ho_tro (id, viec_id, nguoi_nho_id, nguoi_duoc_nho_id)
     values ('dddddddd-0000-0000-0000-000000000001','bbbbbbbb-0000-0000-0000-000000000001',
             '33333333-3333-3333-3333-333333333333','44444444-4444-4444-4444-444444444444')$q$) as ket_qua,
  'OK' as mong_doi;
select 'nv TỰ NHẬN hộ lời nhờ' as phep, thu('33333333-3333-3333-3333-333333333333',
  $q$update yeu_cau_ho_tro set trang_thai='da_nhan'
     where id='dddddddd-0000-0000-0000-000000000001'$q$) as ket_qua,
  'CHAN hoặc OK(0)' as mong_doi;
select 'nv2 tự bấm nhận' as phep, thu('44444444-4444-4444-4444-444444444444',
  $q$update yeu_cau_ho_tro set trang_thai='da_nhan'
     where id='dddddddd-0000-0000-0000-000000000001'$q$) as ket_qua,
  'OK(1)' as mong_doi;

select '--- NHẬT KÝ không ai sửa được ---' as muc;
select 'qt xoá nhật ký' as phep, thu('11111111-1111-1111-1111-111111111111',
  $q$delete from nhat_ky$q$) as ket_qua, 'OK(0) — không có policy delete' as mong_doi;

reset role;
