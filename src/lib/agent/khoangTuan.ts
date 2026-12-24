/**
 * Đọc các cách nói khoảng thời gian theo tuần/tháng thành ngày đầu–ngày cuối.
 *
 * "tuần đầu tháng 12", "2 tuần đầu tháng 1", "tuần cuối tháng 12",
 * "tuần 21/12 đến 27/12", "tháng 12"…
 *
 * Làm ở đây chứ không phó mặc cho model, vì hai lẽ: câu này hay gặp nên để
 * bộ luật đọc được thì không tốn một lượt gọi model; và model hay tính sai
 * ngày — nó không biết hôm nay là ngày nào nếu mình không nhắc.
 *
 * TUẦN Ở ĐÂY BẮT ĐẦU TỪ THỨ HAI, theo lối làm việc ở Việt Nam. "Tuần đầu
 * tháng" là tuần chứa ngày 1, CẮT trong phạm vi tháng — tháng 12/2026 bắt
 * đầu thứ Ba thì tuần đầu là 01/12 đến 06/12, chứ không lấn sang tháng 11.
 *
 * NĂM: không nói năm thì lấy năm của hôm nay; nhưng nếu tháng đó đã qua rồi
 * thì hiểu là năm sau. Tháng 12 mà nói "tháng 1" là nói tháng 1 sắp tới,
 * không phải tháng 1 mười một tháng trước.
 *
 * Hàm thuần, không chạm mạng hay đồng hồ hệ thống (hôm nay truyền vào), nên
 * kiểm được bằng bộ kiểm thường.
 */

import { boDau } from '../docSkillMd'

export interface Khoang { tu_ngay: string; den_ngay: string }

const hai = (n: number) => String(n).padStart(2, '0')
const ISO = (y: number, m: number, d: number) => `${y}-${hai(m)}-${hai(d)}`

/** Số ngày của tháng. */
export function soNgayThang(nam: number, thang: number): number {
  return new Date(Date.UTC(nam, thang, 0)).getUTCDate()
}

/** Thứ trong tuần, 1 = thứ Hai … 7 = Chủ nhật. */
export function thuTrongTuan(y: number, m: number, d: number): number {
  const t = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return t === 0 ? 7 : t
}

/**
 * Tuần thứ n của tháng, cắt trong tháng.
 *
 * n = 1 là tuần chứa ngày 1. n âm đếm ngược: -1 là tuần cuối.
 * Trả null nếu tháng không có tuần thứ n (ví dụ tuần 6 của tháng 28 ngày).
 */
export function tuanCuaThang(nam: number, thang: number, n: number): Khoang | null {
  const het = soNgayThang(nam, thang)
  // Dựng các mốc đầu tuần: ngày 1, rồi mỗi thứ Hai sau đó.
  const dau: number[] = [1]
  for (let d = 2; d <= het; d++) {
    if (thuTrongTuan(nam, thang, d) === 1) dau.push(d)
  }
  const i = n > 0 ? n - 1 : dau.length + n
  if (i < 0 || i >= dau.length) return null
  const tu = dau[i]
  const den = i + 1 < dau.length ? dau[i + 1] - 1 : het
  return { tu_ngay: ISO(nam, thang, tu), den_ngay: ISO(nam, thang, den) }
}

/** Gộp n tuần liên tiếp từ tuần thứ bd. Thiếu tuần thì lấy tới hết tháng. */
export function nhieuTuan(nam: number, thang: number, bd: number, n: number): Khoang | null {
  const d = tuanCuaThang(nam, thang, bd)
  if (!d) return null
  let c = d
  for (let i = 1; i < n; i++) {
    const t = tuanCuaThang(nam, thang, bd + i)
    if (!t) break
    c = t
  }
  return { tu_ngay: d.tu_ngay, den_ngay: c.den_ngay }
}

export function caThang(nam: number, thang: number): Khoang {
  return { tu_ngay: ISO(nam, thang, 1), den_ngay: ISO(nam, thang, soNgayThang(nam, thang)) }
}

/** Chọn năm: không nói năm thì lấy năm nay, trừ khi tháng đó đã qua. */
export function chonNam(thang: number, homNay: string, namNoi?: number): number {
  if (namNoi) return namNoi
  const [y, m] = homNay.split('-').map(Number)
  return thang < m ? y + 1 : y
}

// Viết không dấu, vì câu đã được bỏ dấu trước khi dò.
const SO_CHU: Record<string, number> = {
  mot: 1, hai: 2, ba: 3, bon: 4, tu: 4, nam: 5, sau: 6,
}

function doSo(chu: string): number | null {
  const g = chu.trim().toLowerCase()
  if (/^\d+$/.test(g)) return Number(g)
  return SO_CHU[g] ?? null
}

/**
 * Đọc một câu, tìm cách nói khoảng theo tuần/tháng.
 *
 * Trả null khi không thấy — phía gọi cứ để model lo, chứ hàm này không đoán.
 */
export function docKhoangTuan(cau: string, homNay: string): Khoang | null {
  // BỎ DẤU TRƯỚC KHI DÒ. Nhiều người gõ không dấu, nhất là khi dán nhanh
  // một kế hoạch. Bản đầu chỉ nhận câu có dấu nên "tuan dau thang 1" trượt
  // sạch, và cả lô việc mất ngày — bộ kiểm trình duyệt bắt được chỗ này.
  const c = boDau(cau)

  // "2 tuần đầu tháng 1", "hai tuần đầu tháng 1/2027"
  let m = /(\d+|mot|hai|ba|bon|tu)\s*tuan\s*(?:dau(?:\s*tien)?)\s*(?:cua\s*)?thang\s*(\d{1,2})(?:\s*[/\-]\s*(\d{4}))?/.exec(c)
  if (m) {
    const n = doSo(m[1]); const t = Number(m[2])
    if (n && t >= 1 && t <= 12) {
      return nhieuTuan(chonNam(t, homNay, m[3] ? Number(m[3]) : undefined), t, 1, n)
    }
  }

  // "tuần cuối tháng 12"
  m = /tuan\s*(?:cuoi(?:\s*cung)?|chot)\s*(?:cua\s*)?thang\s*(\d{1,2})(?:\s*[/\-]\s*(\d{4}))?/.exec(c)
  if (m) {
    const t = Number(m[1])
    if (t >= 1 && t <= 12) {
      return tuanCuaThang(chonNam(t, homNay, m[2] ? Number(m[2]) : undefined), t, -1)
    }
  }

  // "tuần đầu tháng 12", "tuần thứ 2 tháng 12", "tuần 3 của tháng 12"
  m = /tuan\s*(?:thu\s*)?(dau(?:\s*tien)?|\d+|mot|hai|ba|bon|tu|nam)\s*(?:cua\s*)?thang\s*(\d{1,2})(?:\s*[/\-]\s*(\d{4}))?/.exec(c)
  if (m) {
    const n = /dau/.test(m[1]) ? 1 : doSo(m[1])
    const t = Number(m[2])
    if (n && t >= 1 && t <= 12) {
      return tuanCuaThang(chonNam(t, homNay, m[3] ? Number(m[3]) : undefined), t, n)
    }
  }

  // "cả tháng 12", "trong tháng 12" — chỉ nhận khi có chữ dẫn, kẻo nuốt mất
  // "hạn 5 tháng 12" vốn là một ngày cụ thể.
  m = /(?:ca|trong|suot)\s*thang\s*(\d{1,2})(?:\s*[/\-]\s*(\d{4}))?/.exec(c)
  if (m) {
    const t = Number(m[1])
    if (t >= 1 && t <= 12) {
      return caThang(chonNam(t, homNay, m[2] ? Number(m[2]) : undefined), t)
    }
  }

  return null
}
