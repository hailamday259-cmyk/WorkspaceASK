/**
 * Nối sang bộ chạy việc đặt riêng (Railway hoặc bất cứ máy chủ nào của công
 * ty): gửi việc sang đó, nhận về tiến trình và sản phẩm.
 *
 * Vì sao tách khỏi lam-viec: phần đọc câu trả lời là phần dễ sai nhất và phải
 * kiểm được mà không cần dựng máy chủ.
 *
 * Vì sao đọc rộng tay: máy chủ bên kia không do app này viết, nên tên trường
 * có thể là cong_cu hay tool hay name. Đọc rộng để nối được ngay, NHƯNG không
 * bịa: thiếu sản phẩm là lỗi, thiếu tiến trình là tiến trình rỗng — và màn
 * hình đã có sẵn câu cảnh báo "model không mở trang nào" cho đúng trường hợp
 * đó. Không bao giờ dựng ra một bước mà máy chủ không hề báo.
 */

import type { Buoc } from './buoc.ts'

/** Chỉ cho gọi ra https, và không cho trỏ vào mạng nội bộ. */
const IP_RIENG =
  /^(10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|fc|fd|fe80:)/i

/**
 * Kiểm địa chỉ bộ chạy trước khi gọi.
 *
 * Địa chỉ này do người quản trị đặt trong secret, không phải do model hay
 * người dùng nhập. Nhưng một secret đặt nhầm thành http:// là gửi cả lời nhắc
 * và nội dung việc đi dưới dạng chữ thường, nên vẫn chặn ở đây.
 * Cho phép http với localhost để còn kiểm thử được.
 */
export function kiemDiaChiChay(tho: string): { url: string } | { loi: string } {
  let u: URL
  try { u = new URL(tho) } catch { return { loi: 'Địa chỉ bộ chạy không hợp lệ.' } }

  const noiBo = u.hostname === 'localhost' || u.hostname === '127.0.0.1'
  if (u.protocol === 'http:' && !noiBo) {
    return { loi: 'Địa chỉ bộ chạy phải là https, trừ localhost khi kiểm thử.' }
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') {
    return { loi: `Không gọi giao thức ${u.protocol}` }
  }
  if (!noiBo && IP_RIENG.test(u.hostname)) {
    return { loi: 'Không gọi địa chỉ nội bộ.' }
  }
  return { url: u.toString() }
}

/** Lấy giá trị đầu tiên có thật trong mấy tên trường có thể có. */
function lay(o: Record<string, unknown>, ...ten: string[]): unknown {
  for (const t of ten) {
    const v = o[t]
    if (v !== undefined && v !== null && v !== '') return v
  }
  return undefined
}

function chuoiHoa(v: unknown, toiDa = 200): string {
  if (typeof v === 'string') return v.length > toiDa ? v.slice(0, toiDa) + '…' : v
  if (v === undefined || v === null) return ''
  const c = JSON.stringify(v)
  return c.length > toiDa ? c.slice(0, toiDa) + '…' : c
}

/**
 * Đọc một bước trong tiến trình máy chủ bên kia trả về.
 * Không có tên công cụ thì bỏ bước đó: một bước không biết là bước gì thì
 * không giúp ai truy được điều gì.
 */
export function docBuoc(tho: unknown): Buoc | null {
  if (!tho || typeof tho !== 'object' || Array.isArray(tho)) return null
  const o = tho as Record<string, unknown>

  const ten = lay(o, 'cong_cu', 'tool', 'tool_name', 'name', 'buoc')
  if (typeof ten !== 'string' || !ten.trim()) return null

  const ts = lay(o, 'tham_so', 'input', 'arguments', 'args', 'params')
  const thamSo: Record<string, unknown> =
    ts && typeof ts === 'object' && !Array.isArray(ts)
      ? (ts as Record<string, unknown>)
      : ts !== undefined ? { gia_tri: ts } : {}

  const loi = lay(o, 'loi', 'error', 'err')
  const hong =
    o.hong === true || o.ok === false || o.success === false ||
    o.status === 'error' || o.status === 'failed' ||
    (loi !== undefined && loi !== false)

  let tom = chuoiHoa(lay(o, 'tom_tat', 'summary', 'ket_qua', 'result', 'output', 'message'))
  if (!tom && loi !== undefined) tom = chuoiHoa(loi)
  if (!tom) tom = hong ? 'bước hỏng, máy chủ không nói rõ' : 'máy chủ không mô tả bước này'

  return { cong_cu: ten.trim(), tham_so: thamSo, tom_tat: tom, hong, giay: docGiay(o) }
}

/** Thời gian một bước: giây, hoặc mili giây nếu máy chủ trả bằng mili. */
function docGiay(o: Record<string, unknown>): number {
  const ms = lay(o, 'ms', 'mili', 'duration_ms', 'elapsed_ms')
  if (typeof ms === 'number' && isFinite(ms) && ms >= 0) return Math.round(ms / 100) / 10
  const g = lay(o, 'giay', 'seconds', 'duration', 'elapsed')
  if (typeof g === 'number' && isFinite(g) && g >= 0) return Math.round(g * 10) / 10
  return 0
}

/** Đọc cả tiến trình. Không có hoặc không phải mảng thì là rỗng, không phải lỗi. */
export function docTienTrinh(tho: unknown, toiDa = 200): Buoc[] {
  if (!tho || typeof tho !== 'object') return []
  const o = tho as Record<string, unknown>
  const ds = lay(o, 'tien_trinh', 'buoc', 'steps', 'trace', 'progress', 'events')
  if (!Array.isArray(ds)) return []
  const ra: Buoc[] = []
  for (const x of ds) {
    const b = docBuoc(x)
    if (b) ra.push(b)
    if (ra.length >= toiDa) break
  }
  return ra
}

/**
 * Đọc sản phẩm. Thiếu sản phẩm là LỖI, không phải chuỗi rỗng: nộp một bản
 * trắng vào hàng chờ soi còn tệ hơn là báo hỏng.
 */
export function docSanPham(tho: unknown): { chu: string } | { loi: string } {
  if (!tho || typeof tho !== 'object') return { loi: 'Bộ chạy trả về thứ không phải JSON.' }
  const o = tho as Record<string, unknown>

  const loi = lay(o, 'loi', 'error')
  const sp = lay(o, 'san_pham', 'dau_ra', 'ket_qua', 'output', 'content', 'text', 'result')

  if (typeof sp === 'string' && sp.trim()) return { chu: sp }
  // Dạng tương thích OpenAI, phòng khi bộ chạy trả thẳng câu trả lời của model.
  const ch = o.choices
  if (Array.isArray(ch) && ch[0] && typeof ch[0] === 'object') {
    const m = (ch[0] as Record<string, unknown>).message
    if (m && typeof m === 'object') {
      const c = (m as Record<string, unknown>).content
      if (typeof c === 'string' && c.trim()) return { chu: c }
    }
  }
  if (loi !== undefined) return { loi: chuoiHoa(loi, 300) }
  return { loi: 'Bộ chạy không trả về sản phẩm nào.' }
}

/** Số trang bộ chạy đã tải, nếu nó có báo. Không có thì đếm bước tải trang. */
export function docSoTai(tho: unknown, buoc: Buoc[]): number {
  const o = (tho ?? {}) as Record<string, unknown>
  const n = lay(o, 'so_lan_tai', 'fetches', 'so_trang')
  if (typeof n === 'number' && isFinite(n) && n >= 0) return Math.round(n)
  return buoc.filter((b) => /tai_trang|fetch|tai|get/i.test(b.cong_cu)).length
}

/** Token đã tốn, nếu bộ chạy có báo. Không có thì 0 — không đoán. */
export function docTon(tho: unknown): { vao: number; ra: number } {
  const o = (tho ?? {}) as Record<string, unknown>
  const t = lay(o, 'ton', 'usage', 'tokens')
  if (!t || typeof t !== 'object') return { vao: 0, ra: 0 }
  const u = t as Record<string, unknown>
  const so = (v: unknown) => (typeof v === 'number' && isFinite(v) && v >= 0 ? Math.round(v) : 0)
  return {
    vao: so(lay(u, 'vao', 'prompt_tokens', 'input_tokens', 'input')),
    ra: so(lay(u, 'ra', 'completion_tokens', 'output_tokens', 'output')),
  }
}

/** Tên mô hình bộ chạy đã dùng, để màn hình nói đúng cái đã chạy. */
export function docMoHinh(tho: unknown): string {
  const o = (tho ?? {}) as Record<string, unknown>
  const m = lay(o, 'mo_hinh', 'model', 'engine')
  return typeof m === 'string' && m.trim() ? m.trim() : 'không rõ'
}
