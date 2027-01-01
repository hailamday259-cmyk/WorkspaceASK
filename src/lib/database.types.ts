// Kiểu dữ liệu khớp supabase/migrations/0001_schema.sql.
// Khi đổi lược đồ, sinh lại bằng:
//   supabase gen types typescript --project-id hqrglhgilnhfjtytquav > src/lib/database.types.ts

export type VaiTro = 'quan_tri' | 'quan_ly' | 'nhan_vien' | 'chi_xem'

export type TrangThaiViec =
  | 'chua_lam' | 'dang_lam' | 'ai_dang_chay'
  | 'cho_nguoi' | 'dang_dung' | 'xong' | 'huy'

export type LoaiDuAn = 'day' | 'duy_tri'
export type TrangThaiDeXuat = 'cho_duyet' | 'da_duyet' | 'tu_choi' | 'het_han'
export type TrangThaiHoTro = 'cho_nhan' | 'da_nhan' | 'tu_choi'

export interface Nguoi {
  id: string
  email: string
  ho_ten: string
  vai_tro: VaiTro
  quy_gio_ngay: number
  dang_lam_viec: boolean
  /** Phòng ban chính. Null nghĩa là chưa xếp phòng — người đó không thấy tệp
   *  của phòng nào cả, trừ khi là quản trị. */
  phong_ban_ma: string | null
  tao_luc: string
}

export interface DuAn {
  id: string
  ma: string
  ten: string
  /** Tên khách gõ tay, có từ trước khi có bảng khach_hang. Giữ để không mất dữ liệu cũ. */
  khach_hang: string | null
  /** Khách trong bảng khach_hang. Null với dự án tạo trước khi có bảng ấy. */
  khach_hang_id: string | null
  so_hop_dong: string | null
  loai: LoaiDuAn
  ngay_bat_dau: string | null
  ngay_ket_thuc: string | null
  phu_trach_id: string | null
  dang_chay: boolean
  tao_luc: string
}

export interface Viec {
  id: string
  ma: string | null
  ten: string
  mo_ta: string | null
  du_an_id: string | null
  dinh_muc_id: string | null
  nguoi_lam_id: string | null
  nguoi_tao_id: string | null
  viec_cha_id: string | null
  trang_thai: TrangThaiViec
  uu_tien: number
  gio_uoc: number | null
  bat_dau: string | null
  han: string | null
  xong_luc: string | null
  chuan_ma: string | null
  tu_agent: boolean
  tao_luc: string
  sua_luc: string
}

export interface DinhMucViec {
  id: string
  ma: string
  ten: string
  gio_uoc: number
  nhom: string | null
  ghi_chu: string | null
}

export interface Kpi {
  id: string
  du_an_id: string
  ten: string
  moc: string | null
  muc_tieu_thang: number | null
  muc_tieu_cuoi: number | null
  don_vi: string | null
  tao_luc: string
}

export interface KpiThucTe {
  id: string
  kpi_id: string
  ky: string
  gia_tri: number
  nhap_boi_id: string | null
  nhap_luc: string
}

export interface YeuCauHoTro {
  id: string
  viec_id: string
  nguoi_nho_id: string
  nguoi_duoc_nho_id: string
  loi_nhan: string | null
  trang_thai: TrangThaiHoTro
  tao_luc: string
  tra_loi_luc: string | null
}

export interface DeXuatLich {
  id: string
  phien_id: string | null
  nguoi_yeu_cau_id: string | null
  tom_tat: string
  viec_de_xuat: ViecDeXuat[]
  /** 'chat' = người gõ; 'tu_dong' = lượt soạn theo lịch. */
  nguon?: string
  /** Mã các skill model đã đọc trước khi soạn đề xuất này. */
  chuan_ma?: string[]
  mo_hinh?: string | null
  canh_bao: CanhBao[]
  trang_thai: TrangThaiDeXuat
  nguoi_duyet_id: string | null
  duyet_luc: string | null
  ly_do_tu_choi: string | null
  tao_luc: string
  het_han_luc: string
}

/** Một việc trong đề xuất của agent — chưa nằm trong bảng viec. */
export interface ViecDeXuat {
  /**
   * id của hàng trong bảng viec mà đề xuất này muốn đổi lịch.
   *
   * null nghĩa là VIỆC MỚI, chưa có trong bảng — lượt soạn tự động đề xuất
   * như vậy. Hàm duyệt nhìn trường này để biết nên UPDATE hay INSERT; đoán
   * sai chiều thì hoặc nhân đôi việc, hoặc sửa nhầm việc của người khác.
   */
  viec_id: string | null
  ten: string
  nguoi_lam_id: string | null
  bat_dau: string | null
  han: string | null
  gio_uoc: number
  du_an_id: string | null
  /** Giờ làm từng ngày. Không có cái này thì không vẽ được tải theo ngày. */
  lat: { ngay: string; gio: number }[]
  /** Giá trị trước khi đổi, để người duyệt thấy cái gì đang thay đổi. */
  cu?: { bat_dau: string | null; han: string | null; nguoi_lam_id: string | null }
  /** Chỉ với việc mới: bước chuẩn gắn vào việc, để sau này giao được cho AI. */
  chuan_ma?: string | null
  /** Chỉ với việc mới: vì sao lượt chạy tự động đề xuất việc này. */
  vi_sao?: string | null
}

/** Cảnh báo do bộ xếp lịch sinh ra; xem CanhBaoXep trong scheduler.ts. */
export interface CanhBao {
  loai:
    | 'vong_phu_thuoc' | 'thieu_nguoi' | 'tre_han'
    | 'qua_tai' | 'vuot_moc' | 'khong_xep_duoc' | 'du_lieu_sai'
  thong_diep: string
  khoa_viec?: string
  nguoi_id?: string
  ngay?: string
  gio_thieu?: number
  ngay_tre?: number
}

export interface PhienChat {
  id: string
  du_an_id: string | null
  nguoi_id: string
  tieu_de: string | null
  tao_luc: string
  sua_luc: string
}

export interface TinNhan {
  id: string
  phien_id: string
  vai: 'user' | 'assistant' | 'tool' | 'system'
  noi_dung: unknown
  model: string | null
  token_vao: number | null
  token_ra: number | null
  tao_luc: string
}

export interface ThanhVienDuAn {
  du_an_id: string
  nguoi_id: string
  la_quan_ly: boolean
}

export interface NgayNghi {
  ngay: string
  nguoi_id: string | null
  ly_do: string | null
}

export interface LatViec {
  viec_id: string
  ngay: string
  nguoi_id: string
  gio: number
}

/* ------------------------------------------------------------- Kaizen */

export interface ChuanSkill {
  id: string
  ma: string
  ten: string
  noi_dung: string
  /** Agent giữ chuẩn này. Chính tệp SKILL.md khai, null khi chuẩn không khai. */
  agent_ma: string | null
  phien_ban: number
  dang_dung: boolean
  tao_luc: string
  sua_luc: string
}

export interface KetQuaModel {
  id: string
  viec_id: string | null
  chuan_ma: string | null
  ben: string
  mo_hinh: string | null
  dau_vao: string | null
  dau_ra: string
  nguoi_tao_id: string | null
  da_soi: boolean
  tao_luc: string
}

export interface LoiKaizen {
  muc: 'nang' | 'vua' | 'nho'
  trich: string
  vi_sao: string
  sua_thanh: string
}

export interface DanhGiaKaizen {
  id: string
  ket_qua_id: string
  lan_quet_id: string | null
  diem: number | null
  dat: boolean
  loi: LoiKaizen[]
  tao_luc: string
}

export interface BaiHoc {
  id: string
  chuan_ma: string | null
  noi_dung: string
  vi_du_sai: string | null
  vi_du_dung: string | null
  so_lan_gap: number
  trang_thai: 'cho_duyet' | 'dang_dung' | 'bo'
  nguoi_duyet_id: string | null
  duyet_luc: string | null
  tao_luc: string
}

export interface LanQuet {
  id: string
  bat_dau_luc: string
  xong_luc: string | null
  trang_thai: 'dang_chay' | 'xong' | 'loi' | 'bo_qua'
  so_ket_qua: number
  so_dat: number
  so_bai_hoc_moi: number
  ly_do_bo_qua: string | null
  loi: string | null
  ton: { vao: number; ra: number } | null
}

export interface CaiDat {
  id: string
  cho_phep_train: boolean
  tu_duyet_bai_hoc: boolean
  so_bai_moi_lan: number
  nguoi_sua_id: string | null
  sua_luc: string
}


/* ------------------------------------------------- khách hàng và La bàn */

export type TrangThaiKhach = 'cho_duyet' | 'chinh_thuc' | 'tu_choi'

export interface KhachHang {
  id: string
  ma: string
  ten: string
  ten_day_du: string | null
  nganh: string | null
  website: string | null
  dau_moi: string | null
  phu_trach_id: string | null
  nhan: string[]
  trang_thai: TrangThaiKhach
  nguoi_them_id: string | null
  nguoi_duyet_id: string | null
  duyet_luc: string | null
  ghi_chu_duyet: string | null
  kho_github: string | null
  goi_nganh: string[]
  tao_luc: string
  sua_luc: string
}

export type TrangThaiHoSo = 'nhap' | 'cho_duyet' | 'da_duyet'

/** Một mục trong danh mục La bàn, ví dụ C-DA-03 "KPI cam kết". */
export interface MucHoSo {
  ma: string
  ten: string
  dang_nhap: string
  tep_mau: string | null
  o_cu_gop_vao: string | null
  thu_tu: number
  dang_dung: boolean
}

/** Nội dung một mục La bàn ở MỘT dự án. */
export interface HoSoDuAn {
  id: string
  du_an_id: string
  muc_ma: string
  noi_dung: string | null
  tep_github: string | null
  trang_thai: TrangThaiHoSo
  nguoi_sua_id: string | null
  nguoi_duyet_id: string | null
  duyet_luc: string | null
  tao_luc: string
  sua_luc: string
}

/* ------------------------------------------------------------ agent */

/** Một vai trò agent trong danh mục, ví dụ 'content' — Content. */
export interface Agent {
  ma: string
  ten: string
  nhom: string
  /** Phòng ban của agent (0017). Null với agent chưa xếp phòng. */
  phong_ban_ma: string | null
  mo_ta: string | null
  thu_tu: number
  dang_dung: boolean
}

/** Agent được chọn vào một dự án, kèm người phụ trách. */
export interface AgentDuAn {
  id: string
  du_an_id: string
  agent_ma: string
  nguoi_phu_trach_id: string | null
  ghi_chu: string | null
  nguoi_them_id: string | null
  tao_luc: string
  sua_luc: string
}
