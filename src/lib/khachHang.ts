import type { DuAn, HoSoDuAn, KhachHang, Nguoi, TrangThaiKhach } from './database.types'

export interface LocKhach {
  tim?: string
  /** Một nhãn dịch vụ, ví dụ 'Duy trì'. Rỗng nghĩa là mọi dịch vụ. */
  dichVu?: string
  trangThai?: TrangThaiKhach | ''
}

const bo = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd')

/**
 * Lọc danh sách khách.
 *
 * Tìm kiếm bỏ dấu cả hai phía: người dùng gõ "duy tri" phải ra "Duy trì". Gõ
 * đúng dấu mới tìm được thì ô tìm kiếm coi như vô dụng với tiếng Việt.
 */
export function locKhach(ds: KhachHang[], loc: LocKhach = {}): KhachHang[] {
  const tim = bo((loc.tim ?? '').trim())
  return ds.filter((k) => {
    if (loc.trangThai && k.trang_thai !== loc.trangThai) return false
    if (loc.dichVu && !k.nhan.includes(loc.dichVu)) return false
    if (!tim) return true
    const kho = bo([k.ten, k.ma, k.ten_day_du ?? '', k.nganh ?? '',
                    k.website ?? '', ...k.goi_nganh].join(' '))
    return kho.includes(tim)
  })
}

export interface ThongKeKhach {
  tatCa: number
  hopDong: number
  dangThucThi: number
  choDuyet: number
}

/**
 * Ba con số đầu màn.
 *
 * "Đang thực thi" đếm khách CÓ ÍT NHẤT MỘT DỰ ÁN đang chạy, không phải khách
 * chính thức. Một khách đã ký nhưng chưa mở dự án nào thì chưa thực thi gì cả;
 * gộp hai số đó lại là báo cáo sai mức độ bận của công ty.
 */
export function thongKeKhach(ds: KhachHang[], duAn: DuAn[]): ThongKeKhach {
  const coChay = new Set(
    duAn.filter((d) => d.dang_chay && d.khach_hang_id).map((d) => d.khach_hang_id as string),
  )
  return {
    tatCa: ds.length,
    hopDong: ds.filter((k) => k.trang_thai === 'chinh_thuc').length,
    dangThucThi: ds.filter((k) => coChay.has(k.id)).length,
    choDuyet: ds.filter((k) => k.trang_thai === 'cho_duyet').length,
  }
}

/** Mọi nhãn dịch vụ có thật trong danh sách, để dựng dải nút lọc. */
export function nhanDangCo(ds: KhachHang[]): string[] {
  const t = new Set<string>()
  for (const k of ds) for (const n of k.nhan) t.add(n)
  // Dựng dải nút từ nhãn CÓ THẬT, không đóng cứng danh sách: nút lọc ra 0 dòng
  // làm người dùng tưởng mất dữ liệu.
  return [...t].sort((a, b) => a.localeCompare(b, 'vi'))
}

export interface TienDoLaBan { daDuyet: number; tong: number }

/**
 * Tiến độ La bàn của một khách: gộp mọi dự án của khách ấy.
 *
 * La bàn gắn với DỰ ÁN chứ không gắn với khách, nên phải cộng qua các dự án.
 * Khách chưa có dự án nào thì trả null — "0/11" sẽ bị đọc thành "đã mở ra mà
 * chưa điền gì", khác hẳn với "chưa có dự án để mà điền".
 */
export function tienDoLaBan(
  khachId: string, duAn: DuAn[], hoSo: HoSoDuAn[], soMuc: number,
): TienDoLaBan | null {
  const cua = duAn.filter((d) => d.khach_hang_id === khachId).map((d) => d.id)
  if (cua.length === 0) return null
  const trong = new Set(cua)
  const daDuyet = hoSo.filter(
    (h) => trong.has(h.du_an_id) && h.trang_thai === 'da_duyet',
  ).length
  return { daDuyet, tong: soMuc * cua.length }
}

export const NHAN_TRANG_THAI_KHACH: Record<TrangThaiKhach, string> = {
  cho_duyet: 'Chờ duyệt',
  chinh_thuc: 'Chính thức',
  tu_choi: 'Từ chối',
}

/**
 * Một ô của tệp CSV.
 *
 * Ô mở đầu bằng = + - @ hoặc tab bị Excel và Google Sheets coi là CÔNG THỨC
 * và chạy khi mở tệp. Tên khách là do người dùng gõ, nên "=cmd|..." lọt vào
 * được. Chặn bằng cách thêm dấu nháy đơn ở đầu: ô vẫn đọc ra đúng chữ, nhưng
 * không còn là công thức.
 */
export function oCsv(gt: unknown): string {
  let s = gt === null || gt === undefined ? '' : String(gt)
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s
  return '"' + s.replace(/"/g, '""') + '"'
}

export function raCsv(ds: KhachHang[], nguoi: Nguoi[] = []): string {
  const ten = new Map(nguoi.map((n) => [n.id, n.ho_ten]))
  const dau = ['Mã khách', 'Tên khách hàng', 'Ngành', 'Gói ngành', 'Dịch vụ',
               'Website', 'Đầu mối', 'Người phụ trách', 'Tình trạng']
  const dong = ds.map((k) => [
    k.ma, k.ten, k.nganh ?? '', k.goi_nganh.join(' · '), k.nhan.join(' · '),
    k.website ?? '', k.dau_moi ?? '',
    k.phu_trach_id ? (ten.get(k.phu_trach_id) ?? '') : '',
    NHAN_TRANG_THAI_KHACH[k.trang_thai],
  ])
  // \ufeff để Excel nhận ra UTF-8; thiếu nó thì tiếng Việt ra ký tự lạ.
  return '\ufeff' + [dau, ...dong].map((d) => d.map(oCsv).join(',')).join('\r\n')
}

export interface TienDoSetup { phanTram: number; conLai: number; tong: number }

/**
 * Tiến độ setup THẬT: bao nhiêu mục hồ sơ của mọi dự án đã được duyệt.
 *
 * Thanh ở Trang chủ trước đây ghi cứng "17% · còn 5 việc" — một con số bịa,
 * không đổi dù có bao nhiêu dự án hay đã duyệt bao nhiêu mục. Nhìn như số
 * thật nên không ai nghĩ để mà nghi.
 *
 * Chưa có dự án nào thì trả null, chứ không ghi 0% — 0% đọc ra thành "đã mở
 * ra mà chưa làm gì", còn sự thật là chưa có gì để làm.
 */
export function tienDoSetup(
  duAn: DuAn[], hoSo: HoSoDuAn[], soMuc: number,
): TienDoSetup | null {
  if (duAn.length === 0 || soMuc === 0) return null
  const trong = new Set(duAn.map((d) => d.id))
  const tong = soMuc * duAn.length
  const daDuyet = hoSo.filter(
    (h) => trong.has(h.du_an_id) && h.trang_thai === 'da_duyet',
  ).length
  return {
    phanTram: Math.round((daDuyet / tong) * 100),
    conLai: tong - daDuyet,
    tong,
  }
}
