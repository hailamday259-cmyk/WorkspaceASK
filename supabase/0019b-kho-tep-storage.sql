-- Chính sách chặn quyền trên CHÍNH kho tệp (storage.objects).
--
-- CHẠY FILE NÀY TRÊN SUPABASE THẬT, sau khi đã chạy migration 0019_kho_tep.sql.
-- Không đi qua `supabase db push` được vì nó đụng schema storage, schema đó do
-- Supabase quản lý chứ không nằm trong migration của dự án.
--
-- VÌ SAO CẦN, KHI BẢNG tep ĐÃ CHẶN RỒI: bảng tep chặn việc LIỆT KÊ tệp. Nó
-- không chặn việc TẢI tệp. Ai đoán đúng đường dẫn — mà đường dẫn có mã phòng
-- và tên tệp trong đó — là tải được tệp phòng khác mà chẳng cần bảng tep.
--
-- Quy ước đường dẫn: '<ma_phong>/<uuid>-<ten tệp>'. Đoạn đầu là mã phòng.
-- Đổi quy ước đó thì phải sửa cả file này.

-- Kho riêng tư: KHÔNG public. Tệp chỉ lấy được qua link ký hạn giờ.
insert into storage.buckets (id, name, public)
values ('kho-tep', 'kho-tep', false)
on conflict (id) do update set public = false;

-- Đọc: quản trị đọc hết, còn lại chỉ đọc tệp nằm trong thư mục phòng mình.
drop policy if exists kho_tep_doc on storage.objects;
create policy kho_tep_doc on storage.objects for select
  using (
    bucket_id = 'kho-tep'
    and (la_quan_tri() or split_part(name, '/', 1) = phong_cua_toi())
  );

-- Tải lên: đúng thư mục phòng mình, và phải có quyền ghi.
drop policy if exists kho_tep_tai_len on storage.objects;
create policy kho_tep_tai_len on storage.objects for insert
  with check (
    bucket_id = 'kho-tep'
    and (la_quan_tri()
         or (co_quyen_ghi() and split_part(name, '/', 1) = phong_cua_toi()))
  );

-- Ghi đè: chặn luôn, trừ quản trị. Ghi đè một đường dẫn đã có nghĩa là thay
-- nội dung tệp mà bảng tep vẫn ghi tên cũ, cỡ cũ — người xem không biết tệp
-- đã đổi. Muốn đổi thì tải bản mới lên thành tệp khác.
drop policy if exists kho_tep_ghi_de on storage.objects;
create policy kho_tep_ghi_de on storage.objects for update
  using (bucket_id = 'kho-tep' and la_quan_tri());

-- Xoá: quản trị, hoặc chủ tệp trong phòng mình.
drop policy if exists kho_tep_xoa on storage.objects;
create policy kho_tep_xoa on storage.objects for delete
  using (
    bucket_id = 'kho-tep'
    and (la_quan_tri()
         or (split_part(name, '/', 1) = phong_cua_toi()
             and (owner = auth.uid() or auth_vai_tro() = 'quan_ly')))
  );

-- ---------------------------------------------------------- tự kiểm sau khi chạy
--
-- Máy dựng bản mẫu KHÔNG có schema storage nên em không chạy thử được ở đó;
-- em chỉ kiểm được mệnh đề chặn trên bảng giả cùng hình dạng. Anh chạy đoạn
-- dưới trên Supabase thật để tự thấy nó đúng. Thay <ID_NHAN_VIEN_SEO> bằng id
-- một nhân viên phòng SEO lấy từ bảng nguoi.
--
--   set local role authenticated;
--   select set_config('request.jwt.claims',
--     '{"sub":"<ID_NHAN_VIEN_SEO>"}', true);
--   select count(*) as thay_tep_seo from storage.objects
--    where bucket_id='kho-tep' and name like 'seo/%';
--   select count(*) as thay_tep_phong_khac from storage.objects
--    where bucket_id='kho-tep' and name not like 'seo/%';
--
-- thay_tep_phong_khac PHẢI bằng 0. Nếu khác 0 thì chặn quyền đang thủng —
-- đừng cho ai tải tệp thật lên cho tới khi sửa xong.
