/* TỆP NÀY DO MÁY SINH RA — đừng sửa tay.
 * Sinh từ supabase/seed/dinh_muc_viec.sql bằng: npm run dung-dinh-muc
 * Sửa số giờ thì sửa tệp .sql rồi chạy lại lệnh trên.
 */

export interface DinhMucCoSan {
  ma: string
  ten: string
  gio_uoc: number
  nhom: string
  ghi_chu: string
}

export const SO_DINH_MUC_CO_SAN = 58

export const DINH_MUC_CO_SAN: DinhMucCoSan[] = [
  { ma: "pt_website", ten: "Phân tích website", gio_uoc: 6, nhom: "Phân tích", ghi_chu: "Soát toàn site, dựng bản đánh giá hiện trạng" },
  { ma: "pt_doi_thu", ten: "Phân tích đối thủ", gio_uoc: 6, nhom: "Phân tích", ghi_chu: "Thường 3 đến 5 đối thủ" },
  { ma: "pt_khach_hang", ten: "Phân tích khách hàng", gio_uoc: 4, nhom: "Phân tích", ghi_chu: "Chân dung và hành vi tìm kiếm" },
  { ma: "pt_thu_thap", ten: "Làm file thu thập thông tin doanh nghiệp", gio_uoc: 3, nhom: "Phân tích", ghi_chu: "Khách điền, mình dựng form" },
  { ma: "pt_cau_truc", ten: "Xây dựng cấu trúc website", gio_uoc: 5, nhom: "Phân tích", ghi_chu: "Sơ đồ silo" },
  { ma: "pt_keyword_map", ten: "Xây dựng keyword map", gio_uoc: 6, nhom: "Phân tích", ghi_chu: "Gắn mỗi nhóm từ khoá vào một URL đích" },
  { ma: "pt_phan_nhom_key", ten: "Phân nhóm bộ từ khoá", gio_uoc: 4, nhom: "Phân tích", ghi_chu: "Gom theo search intent" },
  { ma: "pt_nghien_cuu_key", ten: "Nghiên cứu từ khoá", gio_uoc: 4, nhom: "Phân tích", ghi_chu: "Một nhóm chủ đề" },
  { ma: "pt_key_aio", ten: "Nghiên cứu từ khoá AIO và GEO", gio_uoc: 4, nhom: "Phân tích", ghi_chu: "Bổ sung vào bài đã có" },
  { ma: "pt_bo_lsi", ten: "Lên bộ LSI cho một URL đích", gio_uoc: 2, nhom: "Phân tích", ghi_chu: "Thường 40 đến 80 từ" },
  { ma: "kh_seo", ten: "Xây dựng kế hoạch SEO", gio_uoc: 5, nhom: "Kế hoạch", ghi_chu: "Kế hoạch tổng của dự án" },
  { ma: "kh_timeline", ten: "Timeline kế hoạch SEO", gio_uoc: 3, nhom: "Kế hoạch", ghi_chu: "Dàn việc theo tuần, theo tháng" },
  { ma: "kh_onsite", ten: "Lên kế hoạch tối ưu onsite", gio_uoc: 3, nhom: "Kế hoạch", ghi_chu: "" },
  { ma: "kh_inlink", ten: "Xây dựng kế hoạch internal link", gio_uoc: 3, nhom: "Kế hoạch", ghi_chu: "" },
  { ma: "kh_offpage", ten: "Lên kế hoạch Offpage", gio_uoc: 3, nhom: "Kế hoạch", ghi_chu: "" },
  { ma: "kh_content", ten: "Xây dựng chiến lược content", gio_uoc: 4, nhom: "Kế hoạch", ghi_chu: "" },
  { ma: "kh_social_entity", ten: "Lên kế hoạch social entity", gio_uoc: 2, nhom: "Kế hoạch", ghi_chu: "Trang tác giả và trang chủ" },
  { ma: "kh_dang_bai_map", ten: "Lên kế hoạch đăng bài Google Map", gio_uoc: 3, nhom: "Kế hoạch", ghi_chu: "" },
  { ma: "kt_audit_crawl", ten: "Audit technical", gio_uoc: 6, nhom: "Kỹ thuật", ghi_chu: "26 hạng mục kỹ thuật" },
  { ma: "kt_audit_cms", ten: "Audit CMS, plugin và bảo mật", gio_uoc: 3, nhom: "Kỹ thuật", ghi_chu: "" },
  { ma: "kt_audit_html", ten: "Audit HTML ngữ nghĩa", gio_uoc: 3, nhom: "Kỹ thuật", ghi_chu: "" },
  { ma: "kt_audit_bo_cuc", ten: "Audit bố cục trang", gio_uoc: 3, nhom: "Kỹ thuật", ghi_chu: "Một mẫu trang" },
  { ma: "kt_ticket", ten: "Lập ticket sửa kỹ thuật", gio_uoc: 3, nhom: "Kỹ thuật", ghi_chu: "" },
  { ma: "kt_thuc_thi", ten: "Thực thi technical", gio_uoc: 6, nhom: "Kỹ thuật", ghi_chu: "Dev sửa theo ticket" },
  { ma: "kt_thuc_thi_inlink", ten: "Thực thi internal link", gio_uoc: 6, nhom: "Kỹ thuật", ghi_chu: "" },
  { ma: "kt_check_nhanh", ten: "Check technical", gio_uoc: 1, nhom: "Kỹ thuật", ghi_chu: "Soát nhanh một hạng mục: 404, redirect, index" },
  { ma: "kt_do_luong", ten: "Cài đặt và tối ưu đo lường", gio_uoc: 3, nhom: "Kỹ thuật", ghi_chu: "GA4, Search Console, thẻ chuyển đổi" },
  { ma: "os_thuc_thi", ten: "Thực thi tối ưu onsite", gio_uoc: 6, nhom: "Onsite", ghi_chu: "" },
  { ma: "os_bo_sua_onpage", ten: "Lập bộ sửa onpage cho một URL", gio_uoc: 2, nhom: "Onsite", ghi_chu: "" },
  { ma: "os_cap_nhat_cms", ten: "Cập nhật onpage lên CMS", gio_uoc: 1, nhom: "Onsite", ghi_chu: "Một URL" },
  { ma: "ct_brief", ten: "Viết brief cho một bài", gio_uoc: 2, nhom: "Content", ghi_chu: "" },
  { ma: "ct_outline", ten: "Lên outline bài viết", gio_uoc: 1, nhom: "Content", ghi_chu: "" },
  { ma: "ct_viet_bai", ten: "Viết một bài chuẩn SEO", gio_uoc: 4, nhom: "Content", ghi_chu: "" },
  { ma: "ct_bai_ve_tinh", ten: "Hỗ trợ bài viết vệ tinh", gio_uoc: 2, nhom: "Content", ghi_chu: "" },
  { ma: "ct_dang_bai", ten: "Đăng bài lên website", gio_uoc: 1, nhom: "Content", ghi_chu: "Một bài, kèm ảnh và thẻ" },
  { ma: "ct_audit_content", ten: "Audit content", gio_uoc: 8, nhom: "Content", ghi_chu: "Cả site" },
  { ma: "ct_toi_uu_bai_cu", ten: "Tối ưu lại một bài đã đăng", gio_uoc: 2, nhom: "Content", ghi_chu: "" },
  { ma: "op_audit_backlink", ten: "Audit backlink", gio_uoc: 3, nhom: "Offpage", ghi_chu: "Xuất hệ thống backlink, chấm chất lượng" },
  { ma: "op_loai_toxic", ten: "Loại backlink xấu", gio_uoc: 2, nhom: "Offpage", ghi_chu: "Lập danh sách disavow" },
  { ma: "op_brief_author", ten: "Brief và thống nhất thông tin author", gio_uoc: 2, nhom: "Offpage", ghi_chu: "" },
  { ma: "op_content_author", ten: "Triển khai content author", gio_uoc: 3, nhom: "Offpage", ghi_chu: "" },
  { ma: "op_social_entity", ten: "Đăng ký một lô social entity", gio_uoc: 4, nhom: "Offpage", ghi_chu: "Khoảng 100 tài khoản" },
  { ma: "op_social_profile", ten: "Thực thi social profile", gio_uoc: 3, nhom: "Offpage", ghi_chu: "" },
  { ma: "op_social_matrix", ten: "Đăng bài social matrix", gio_uoc: 1, nhom: "Offpage", ghi_chu: "Một lượt đăng, nhiều nền tảng" },
  { ma: "op_dang_facebook", ten: "Đăng bài Facebook", gio_uoc: 1, nhom: "Offpage", ghi_chu: "" },
  { ma: "op_dang_map", ten: "Đăng bài Google Map", gio_uoc: 1, nhom: "Offpage", ghi_chu: "" },
  { ma: "op_guest_post", ten: "Đặt guest post", gio_uoc: 2, nhom: "Offpage", ghi_chu: "Một bài, kể cả liên hệ trang" },
  { ma: "op_bao_pr", ten: "Đặt báo PR", gio_uoc: 3, nhom: "Offpage", ghi_chu: "Một bài" },
  { ma: "op_text_link", ten: "Đặt text link báo", gio_uoc: 2, nhom: "Offpage", ghi_chu: "Một lô" },
  { ma: "op_toi_uu_gmb", ten: "Tối ưu thông tin Google My Business", gio_uoc: 3, nhom: "Offpage", ghi_chu: "" },
  { ma: "op_hinh_anh_maps", ten: "Tối ưu hình ảnh Maps", gio_uoc: 3, nhom: "Offpage", ghi_chu: "" },
  { ma: "qt_hop_chot", ten: "Họp chốt kế hoạch", gio_uoc: 1, nhom: "Quản trị", ghi_chu: "" },
  { ma: "qt_hop_chien_luoc", ten: "Họp chiến lược dự án", gio_uoc: 2, nhom: "Quản trị", ghi_chu: "" },
  { ma: "qt_kick_off", ten: "Kick off dự án", gio_uoc: 2, nhom: "Quản trị", ghi_chu: "" },
  { ma: "qt_duyet_plan", ten: "Duyệt plan và chiến lược", gio_uoc: 2, nhom: "Quản trị", ghi_chu: "SEO Manager soát" },
  { ma: "qt_bao_cao_thang", ten: "Làm báo cáo tháng", gio_uoc: 4, nhom: "Quản trị", ghi_chu: "" },
  { ma: "qt_theo_doi", ten: "Theo dõi tiến độ", gio_uoc: 1, nhom: "Quản trị", ghi_chu: "Một lượt soát trong tuần" },
  { ma: "qt_dao_tao", ten: "Đào tạo về sản phẩm và dịch vụ", gio_uoc: 3, nhom: "Quản trị", ghi_chu: "Một buổi" },
]
