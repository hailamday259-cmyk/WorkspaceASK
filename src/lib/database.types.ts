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
  tao_luc: string
}

export interface DuAn {
  id: string
  ma: string
  ten: string
  khach_hang: string | null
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
  nguoi_yeu_cau_id: string
  tom_tat: string
  viec_de_xuat: ViecDeXuat[]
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
  ten: string
  du_an_id: string | null
  nguoi_lam_id: string | null
  gio_uoc: number | null
  bat_dau: string | null
  han: string | null
  uu_tien: number
  phu_thuoc_vao?: number[]
}

export interface CanhBao {
  loai: 'qua_tai' | 'vuot_moc' | 'thieu_nguoi' | 'vong_phu_thuoc'
  thong_diep: string
  nguoi_id?: string | null
  ngay?: string | null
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
