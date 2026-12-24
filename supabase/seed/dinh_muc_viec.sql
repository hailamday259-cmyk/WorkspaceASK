-- Định mức giờ cho từng loại việc SEO.
--
-- Chạy tệp này trên Supabase (SQL Editor). Chạy lại được nhiều lần: trùng mã
-- thì cập nhật, không nhân đôi.
--
-- SỐ GIỜ Ở ĐÂY LÀ GIỜ LÀM THẬT của một người, không phải số ngày trôi qua.
-- Rút từ cột "khoảng thời gian (ngày)" của timeline dự án đã chạy, trừ đi
-- phần chờ duyệt và chờ khách. Một việc 5 ngày trong timeline thường chỉ là
-- 3 giờ làm, còn lại là chờ.
--
-- CÁCH APP DÙNG: khi tạo việc từ chat mà câu không nói rõ số giờ, app tra
-- bảng này theo TÊN VIỆC. Khớp đúng tên thì lấy giờ ở đây; không khớp thì
-- tạm tính 2 giờ và ghi rõ chữ "tạm tính".
--
-- ĐẶT TÊN PHẢI PHÂN BIỆT ĐƯỢC NHAU. App không đoán bừa: hai dòng khớp
-- ngang nhau với một tên việc thì nó bỏ cả hai. Nên tránh đặt hai dòng chỉ
-- khác nhau ở một chữ cuối.
--
-- Số giờ là mốc của công ty, không phải luật. Thấy lệch thực tế thì sửa
-- thẳng ở đây rồi chạy lại.

insert into dinh_muc_viec (ma, ten, gio_uoc, nhom, ghi_chu) values

-- ------------------------------------------------- phân tích tiền dự án
('pt_website',        'Phân tích website',                      6, 'Phân tích', 'Soát toàn site, dựng bản đánh giá hiện trạng'),
('pt_doi_thu',        'Phân tích đối thủ',                      6, 'Phân tích', 'Thường 3 đến 5 đối thủ'),
('pt_khach_hang',     'Phân tích khách hàng',                   4, 'Phân tích', 'Chân dung và hành vi tìm kiếm'),
('pt_thu_thap',       'Làm file thu thập thông tin doanh nghiệp', 3, 'Phân tích', 'Khách điền, mình dựng form'),
('pt_cau_truc',       'Xây dựng cấu trúc website',              5, 'Phân tích', 'Sơ đồ silo'),
('pt_keyword_map',    'Xây dựng keyword map',                   6, 'Phân tích', 'Gắn mỗi nhóm từ khoá vào một URL đích'),
('pt_phan_nhom_key',  'Phân nhóm bộ từ khoá',                   4, 'Phân tích', 'Gom theo search intent'),
('pt_nghien_cuu_key', 'Nghiên cứu từ khoá',                     4, 'Phân tích', 'Một nhóm chủ đề'),
('pt_key_aio',        'Nghiên cứu từ khoá AIO và GEO',          4, 'Phân tích', 'Bổ sung vào bài đã có'),
('pt_bo_lsi',         'Lên bộ LSI cho một URL đích',            2, 'Phân tích', 'Thường 40 đến 80 từ'),

-- --------------------------------------------------------------- kế hoạch
('kh_seo',            'Xây dựng kế hoạch SEO',                  5, 'Kế hoạch', 'Kế hoạch tổng của dự án'),
('kh_timeline',       'Timeline kế hoạch SEO',                  3, 'Kế hoạch', 'Dàn việc theo tuần, theo tháng'),
('kh_onsite',         'Lên kế hoạch tối ưu onsite',             3, 'Kế hoạch', ''),
('kh_inlink',         'Xây dựng kế hoạch internal link',        3, 'Kế hoạch', ''),
('kh_offpage',        'Lên kế hoạch Offpage',                   3, 'Kế hoạch', ''),
('kh_content',        'Xây dựng chiến lược content',            4, 'Kế hoạch', ''),
('kh_social_entity',  'Lên kế hoạch social entity',             2, 'Kế hoạch', 'Trang tác giả và trang chủ'),
('kh_dang_bai_map',   'Lên kế hoạch đăng bài Google Map',       3, 'Kế hoạch', ''),

-- -------------------------------------------------------------- kỹ thuật
('kt_audit_crawl',    'Audit technical',                        6, 'Kỹ thuật', '26 hạng mục kỹ thuật'),
('kt_audit_cms',      'Audit CMS, plugin và bảo mật',           3, 'Kỹ thuật', ''),
('kt_audit_html',     'Audit HTML ngữ nghĩa',                   3, 'Kỹ thuật', ''),
('kt_audit_bo_cuc',   'Audit bố cục trang',                     3, 'Kỹ thuật', 'Một mẫu trang'),
('kt_ticket',         'Lập ticket sửa kỹ thuật',                3, 'Kỹ thuật', ''),
('kt_thuc_thi',       'Thực thi technical',                     6, 'Kỹ thuật', 'Dev sửa theo ticket'),
('kt_thuc_thi_inlink','Thực thi internal link',                 6, 'Kỹ thuật', ''),
('kt_check_nhanh',    'Check technical',                        1, 'Kỹ thuật', 'Soát nhanh một hạng mục: 404, redirect, index'),
('kt_do_luong',       'Cài đặt và tối ưu đo lường',             3, 'Kỹ thuật', 'GA4, Search Console, thẻ chuyển đổi'),

-- --------------------------------------------------------------- onsite
('os_thuc_thi',       'Thực thi tối ưu onsite',                 6, 'Onsite', ''),
('os_bo_sua_onpage',  'Lập bộ sửa onpage cho một URL',          2, 'Onsite', ''),
('os_cap_nhat_cms',   'Cập nhật onpage lên CMS',                1, 'Onsite', 'Một URL'),

-- -------------------------------------------------------------- content
('ct_brief',          'Viết brief cho một bài',                 2, 'Content', ''),
('ct_outline',        'Lên outline bài viết',                   1, 'Content', ''),
('ct_viet_bai',       'Viết một bài chuẩn SEO',                 4, 'Content', ''),
('ct_bai_ve_tinh',    'Hỗ trợ bài viết vệ tinh',                2, 'Content', ''),
('ct_dang_bai',       'Đăng bài lên website',                   1, 'Content', 'Một bài, kèm ảnh và thẻ'),
('ct_audit_content',  'Audit content',                          8, 'Content', 'Cả site'),
('ct_toi_uu_bai_cu',  'Tối ưu lại một bài đã đăng',             2, 'Content', ''),

-- -------------------------------------------------------------- offpage
('op_audit_backlink', 'Audit backlink',                         3, 'Offpage', 'Xuất hệ thống backlink, chấm chất lượng'),
('op_loai_toxic',     'Loại backlink xấu',                      2, 'Offpage', 'Lập danh sách disavow'),
('op_brief_author',   'Brief và thống nhất thông tin author',   2, 'Offpage', ''),
('op_content_author', 'Triển khai content author',              3, 'Offpage', ''),
('op_social_entity',  'Đăng ký một lô social entity',           4, 'Offpage', 'Khoảng 100 tài khoản'),
('op_social_profile', 'Thực thi social profile',                3, 'Offpage', ''),
('op_social_matrix',  'Đăng bài social matrix',                 1, 'Offpage', 'Một lượt đăng, nhiều nền tảng'),
('op_dang_facebook',  'Đăng bài Facebook',                      1, 'Offpage', ''),
('op_dang_map',       'Đăng bài Google Map',                    1, 'Offpage', ''),
('op_guest_post',     'Đặt guest post',                         2, 'Offpage', 'Một bài, kể cả liên hệ trang'),
('op_bao_pr',         'Đặt báo PR',                             3, 'Offpage', 'Một bài'),
('op_text_link',      'Đặt text link báo',                      2, 'Offpage', 'Một lô'),
('op_toi_uu_gmb',     'Tối ưu thông tin Google My Business',    3, 'Offpage', ''),
('op_hinh_anh_maps',  'Tối ưu hình ảnh Maps',                   3, 'Offpage', ''),

-- ------------------------------------------------------- họp, duyệt, báo cáo
('qt_hop_chot',       'Họp chốt kế hoạch',                      1, 'Quản trị', ''),
('qt_hop_chien_luoc', 'Họp chiến lược dự án',                   2, 'Quản trị', ''),
('qt_kick_off',       'Kick off dự án',                         2, 'Quản trị', ''),
('qt_duyet_plan',     'Duyệt plan và chiến lược',               2, 'Quản trị', 'SEO Manager soát'),
('qt_bao_cao_thang',  'Làm báo cáo tháng',                      4, 'Quản trị', ''),
('qt_theo_doi',       'Theo dõi tiến độ',                       1, 'Quản trị', 'Một lượt soát trong tuần'),
('qt_dao_tao',        'Đào tạo về sản phẩm và dịch vụ',         3, 'Quản trị', 'Một buổi')

on conflict (ma) do update set
  ten = excluded.ten, gio_uoc = excluded.gio_uoc,
  nhom = excluded.nhom, ghi_chu = excluded.ghi_chu;
