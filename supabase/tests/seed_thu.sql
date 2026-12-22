-- Người và dự án cho các bộ kiểm RLS. Chạy lại được nhiều lần.
-- CHỈ dùng trên CSDL thử. KHÔNG BAO GIỜ chạy vào project Supabase thật.
-- Không đụng vào auth.users: bản shim chỉ dựng auth.uid(), không dựng bảng,
-- và nguoi không tham chiếu tới nó.

insert into nguoi (id, email, ho_ten, vai_tro) values
  ('aaaa0000-0000-4000-8000-000000000001','qt@vi-du.vn','Quản trị','quan_tri'),
  ('aaaa0000-0000-4000-8000-000000000002','ql@vi-du.vn','Quản lý','quan_ly'),
  ('aaaa0000-0000-4000-8000-000000000003','nv@vi-du.vn','Nhân viên','nhan_vien'),
  ('aaaa0000-0000-4000-8000-000000000004','ngoai@vi-du.vn','Người ngoài dự án','nhan_vien'),
  ('aaaa0000-0000-4000-8000-000000000005','cx@vi-du.vn','Chỉ xem','chi_xem')
on conflict (id) do nothing;

insert into du_an (id, ma, ten, loai) values
  ('dddd0000-0000-4000-8000-000000000001','DA-THU','Dự án để kiểm','day')
on conflict (id) do nothing;

-- Người ngoài CỐ Ý không có trong bảng thành viên: đó là cái đang kiểm.
insert into thanh_vien_du_an (du_an_id, nguoi_id, la_quan_ly) values
  ('dddd0000-0000-4000-8000-000000000001','aaaa0000-0000-4000-8000-000000000002',true),
  ('dddd0000-0000-4000-8000-000000000001','aaaa0000-0000-4000-8000-000000000003',false),
  ('dddd0000-0000-4000-8000-000000000001','aaaa0000-0000-4000-8000-000000000005',false)
on conflict do nothing;
