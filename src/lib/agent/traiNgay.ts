/**
 * Trải N việc ra đều trong một khoảng ngày.
 *
 * Dùng khi người ta nói "tạo task cho dự án X trong 2 tuần của tháng 1/2027".
 * Trước đây app chỉ biết so_luong và một cái hạn duy nhất, nên 10 việc đều
 * rơi vào CÙNG MỘT NGÀY — nhìn bảng việc thì thấy một cột dồn cục, còn cả
 * hai tuần thì trống.
 *
 * Bỏ thứ Bảy và Chủ nhật theo mặc định: lịch của văn phòng chạy ngày làm
 * việc. Ai cần làm cuối tuần thì đặt boCuoiTuan = false.
 *
 * Việc nhiều hơn số ngày thì KHÔNG bỏ bớt việc — xếp dồn thêm vào các ngày
 * đầu. Bỏ bớt việc người ta giao là thứ không được phép tự quyết.
 */

export interface LoiTrai { loi: string }

function laNgay(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const d = new Date(s + 'T00:00:00Z')
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
}

/** Mọi ngày trong khoảng, đã bỏ cuối tuần nếu được yêu cầu. */
export function ngayLamViec(
  tuNgay: string, denNgay: string, boCuoiTuan = true,
): string[] {
  const ra: string[] = []
  for (let d = tuNgay; d <= denNgay; ) {
    const t = new Date(d + 'T00:00:00Z')
    const thu = t.getUTCDay()
    if (!boCuoiTuan || (thu !== 0 && thu !== 6)) ra.push(d)
    t.setUTCDate(t.getUTCDate() + 1)
    d = t.toISOString().slice(0, 10)
  }
  return ra
}

/**
 * Trả về mảng ngày, mỗi phần tử là hạn của một việc, theo thứ tự.
 *
 * Trải đều: 5 việc trong 10 ngày thì rơi vào ngày 1, 3, 5, 7, 9 — chứ không
 * dồn 5 ngày đầu rồi để 5 ngày sau trống.
 */
export function traiViec(
  soLuong: number, tuNgay: string, denNgay: string, boCuoiTuan = true,
): string[] | LoiTrai {
  if (!Number.isInteger(soLuong) || soLuong < 1) {
    return { loi: 'Số việc phải là số nguyên từ 1 trở lên.' }
  }
  if (!laNgay(tuNgay) || !laNgay(denNgay)) {
    return { loi: 'Ngày phải dạng YYYY-MM-DD và có thật.' }
  }
  if (tuNgay > denNgay) {
    return { loi: `Ngày bắt đầu ${tuNgay} sau ngày kết thúc ${denNgay}.` }
  }

  const ngay = ngayLamViec(tuNgay, denNgay, boCuoiTuan)
  if (!ngay.length) {
    return { loi: `Từ ${tuNgay} đến ${denNgay} không có ngày làm việc nào `
      + '(cả khoảng rơi vào cuối tuần).' }
  }

  // Việc nhiều hơn ngày: chia đều, ngày đầu gánh phần dư.
  if (soLuong >= ngay.length) {
    const ra: string[] = []
    for (let i = 0; i < soLuong; i++) ra.push(ngay[i % ngay.length])
    return ra.sort()
  }

  // Trải đều trong khoảng. Chia khoảng thành soLuong đoạn, lấy ngày đầu mỗi đoạn.
  const ra: string[] = []
  for (let i = 0; i < soLuong; i++) {
    ra.push(ngay[Math.floor((i * ngay.length) / soLuong)])
  }
  return ra
}
