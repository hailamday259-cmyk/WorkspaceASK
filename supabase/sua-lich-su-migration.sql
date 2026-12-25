-- Vá lịch sử migration cho khớp thực tế. Chạy trong SQL Editor của Supabase.
--
-- VÌ SAO CẦN: mấy migration 0009–0012 trước đây được dán tay vào SQL Editor,
-- không chạy qua `supabase db push`. Các bảng và kiểu dữ liệu đã có thật,
-- nhưng CLI không biết — nó chỉ nhìn bảng supabase_migrations.schema_migrations,
-- mà bảng đó chỉ ghi tới 0008. Nên lần push sau nó tưởng 0009 chưa chạy, chạy
-- lại từ đầu, và đụng ngay `type "trang_thai_khach" already exists`.
--
-- Tệp này KHÔNG tạo hay sửa bảng nào. Nó chỉ ghi vào sổ lịch sử rằng những
-- migration nào đã chạy rồi — và chỉ ghi khi VẬT THẬT có mặt, nên không đánh
-- dấu nhầm một migration chưa chạy.
--
-- An toàn chạy nhiều lần.

insert into supabase_migrations.schema_migrations (version, name)
select v, n from (values
  ('0009', 'khach_hang',   'khach_hang'),
  ('0010', 'la_ban_du_an', 'muc_ho_so'),
  ('0011', 'agent',        'agent'),
  ('0012', 'han_muc',      'han_muc_ai')
) as t(v, n, bang)
where to_regclass('public.' || bang) is not null
on conflict (version) do nothing;

-- Xem lại sổ sau khi vá. Phải thấy liền mạch 0001 → 0012 (chưa có 0013).
select version, name from supabase_migrations.schema_migrations order by version;
