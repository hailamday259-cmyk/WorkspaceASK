import type { DuAn, KhachHang } from './database.types'

/**
 * Gợi ý mã dự án từ tên khách.
 *
 * Bỏ dấu, lấy chữ cái, viết hoa, cắt 6 ký tự. "Sàn gỗ Phương Nam" → "SANGOP".
 * Chỉ là GỢI Ý: người dùng sửa được, vì công ty đã có lối đặt mã riêng.
 */
export function goiYMa(tenKhach: string, daCo: string[] = []): string {
  const goc = tenKhach
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd')
    .toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
  if (!goc) return ''
  const co = new Set(daCo.map((m) => m.toUpperCase()))
  if (!co.has(goc)) return goc
  // Trùng thì thêm số. Trả về mã trùng sẵn là chắc chắn bị CSDL từ chối.
  for (let i = 2; i < 100; i++) {
    const thu = goc + i
    if (!co.has(thu)) return thu
  }
  return goc
}

export interface LoiDuAn { truong: string; cau: string }

/**
 * Soát trước khi gửi, để người dùng biết sai ở đâu ngay thay vì chờ CSDL
 * từ chối rồi đọc một câu lỗi tiếng Anh.
 */
export function soatDuAn(
  d: { ma: string; ten: string; ngay_bat_dau: string; ngay_ket_thuc: string },
  maDaCo: string[] = [],
): LoiDuAn[] {
  const loi: LoiDuAn[] = []
  const ma = d.ma.trim()
  if (!ma) loi.push({ truong: 'ma', cau: 'Chưa có mã dự án.' })
  else if (!/^[A-Za-z0-9_-]+$/.test(ma))
    loi.push({ truong: 'ma', cau: 'Mã chỉ gồm chữ, số, gạch ngang và gạch dưới.' })
  else if (maDaCo.some((x) => x.toUpperCase() === ma.toUpperCase()))
    loi.push({ truong: 'ma', cau: `Mã “${ma}” đã có dự án khác dùng.` })

  if (!d.ten.trim()) loi.push({ truong: 'ten', cau: 'Chưa có tên dự án.' })

  // CSDL có check ngay_ket_thuc >= ngay_bat_dau. Bắt ở đây để người dùng thấy
  // câu tiếng Việt, chứ không phải tên ràng buộc trong Postgres.
  if (d.ngay_bat_dau && d.ngay_ket_thuc && d.ngay_ket_thuc < d.ngay_bat_dau)
    loi.push({ truong: 'ngay_ket_thuc', cau: 'Ngày kết thúc trước ngày bắt đầu.' })

  return loi
}

/** Dự án của một khách. */
export function duAnCuaKhach(ds: DuAn[], khachId: string): DuAn[] {
  return ds.filter((d) => d.khach_hang_id === khachId)
}

/**
 * Dự án chưa gắn khách nào.
 *
 * Cột khach_hang cũ là ô chữ tự do, không nối được với bảng khach_hang. Dự án
 * tạo trước khi có bảng khách đều rơi vào đây, nên màn hình phải mời gắn lại
 * chứ không lặng lẽ bỏ qua.
 */
export function duAnChuaCoKhach(ds: DuAn[]): DuAn[] {
  return ds.filter((d) => !d.khach_hang_id)
}

/** Tên khách để hiện ở dòng dự án. */
export function tenKhachCuaDuAn(d: DuAn, khach: KhachHang[]): string | null {
  if (d.khach_hang_id) {
    const k = khach.find((x) => x.id === d.khach_hang_id)
    if (k) return k.ten
    // Có id mà không thấy khách: RLS giấu, hoặc khách đã bị xoá.
    return null
  }
  // Còn ô chữ cũ thì vẫn hiện, kèm dấu hiệu là chưa nối.
  return d.khach_hang?.trim() ? d.khach_hang.trim() : null
}

/** Dự án đã nối hẳn với bảng khách hay mới chỉ có ô chữ cũ. */
export function daNoiKhach(d: DuAn): boolean {
  return !!d.khach_hang_id
}
