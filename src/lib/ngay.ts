/** Tiện ích ngày dạng "YYYY-MM-DD". Mọi phép tính chạy ở UTC để không bị
 *  lệch một ngày khi máy chạy ở múi giờ khác. */

export type Ngay = string

export function laNgayHopLe(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const d = new Date(s + 'T00:00:00Z')
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
}

export function themNgay(s: Ngay, n: number): Ngay {
  const d = new Date(s + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** Số ngày từ a đến b (b - a). Âm nếu b trước a. */
export function cachNgay(a: Ngay, b: Ngay): number {
  const ms = new Date(b + 'T00:00:00Z').getTime() - new Date(a + 'T00:00:00Z').getTime()
  return Math.round(ms / 86_400_000)
}

/** 0 = chủ nhật, 6 = thứ bảy. */
export function thuTrongTuan(s: Ngay): number {
  return new Date(s + 'T00:00:00Z').getUTCDay()
}

export function laCuoiTuan(s: Ngay): boolean {
  const t = thuTrongTuan(s)
  return t === 0 || t === 6
}

export function lonNhat(...ds: (Ngay | null | undefined)[]): Ngay | null {
  let kq: Ngay | null = null
  for (const d of ds) if (d && (!kq || d > kq)) kq = d
  return kq
}

/**
 * "21/12", hoặc "21/12/2027" nếu khác năm hiện tại.
 * `trong` là chữ hiện khi không có ngày — gọi chỗ nào thì đặt cho đúng chỗ đó,
 * vì "chưa đặt hạn" dùng cho ô ngày bắt đầu là sai.
 */
export function nhanNgay(
  s: Ngay | null,
  trong = '—',
  namNay = new Date().getUTCFullYear(),
): string {
  if (!s) return trong
  const [y, m, d] = s.split('-')
  return Number(y) === namNay ? `${d}/${m}` : `${d}/${m}/${y}`
}
