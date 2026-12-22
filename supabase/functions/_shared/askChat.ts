/**
 * Nối sang dịch vụ chat của công ty trên Railway
 * (ask-working-status-agent-ai), giao thức riêng của nó:
 *
 *   POST {goc}/api/chat
 *   header: x-app-password: <mật khẩu ứng dụng>
 *   body:   { messages: [{ role, content }, ...] }
 *   trả về: luồng SSE, mỗi khối cách nhau một dòng trống:
 *             event: delta           data: { "text": "..." }
 *             event: <trạng thái>    data: { "state": "thinking", "message": "..." }
 *           trạng thái: received, thinking, writing, done, error
 *
 * ĐIỀU QUAN TRỌNG NHẤT về dịch vụ này: nó KHÔNG gọi công cụ. "Tiến trình" nó
 * trả ra là trạng thái của model (đã nhận / đang nghĩ / đang viết / xong), chứ
 * không phải nhật ký nó đã tra những gì. Nên nó dùng được cho việc hiểu câu và
 * những bước làm bằng chữ nghĩa thuần, nhưng KHÔNG dùng được cho bước audit —
 * bước đó bắt trích bằng chứng, mà model không mở được trang thì chỉ còn cách
 * bịa. Chỗ gọi phải tự chặn, không phải việc của file này.
 */

/** Một trạng thái dịch vụ báo về trong lúc chạy. */
export interface TrangThaiChay {
  trang_thai: string
  loi_nhan: string
  cat_bot: boolean
}

export interface KetQuaChat {
  chu: string
  trang_thai: TrangThaiChay[]
  /** true khi dịch vụ báo nó cắt bớt câu trả lời vì quá dài. */
  biCat: boolean
}

/** Nhãn tiếng Việt cho các trạng thái dịch vụ dùng. */
export const NHAN_TRANG_THAI_CHAY: Record<string, string> = {
  received: 'Đã nhận yêu cầu',
  thinking: 'Đang suy nghĩ',
  writing: 'Đang viết',
  done: 'Xong',
  error: 'Lỗi',
}

/**
 * Tách một luồng SSE thành các khối. Khối cách nhau bằng một dòng trống.
 * Viết riêng vì Deno không có sẵn bộ đọc SSE, và vì đây là chỗ phải kiểm được
 * bằng chuỗi chứ không phải bằng mạng thật.
 */
export function tachKhoiSSE(dem: string): { khoi: string[]; con: string } {
  const phan = dem.split('\n\n')
  const con = phan.pop() ?? ''
  return { khoi: phan, con }
}

/**
 * Đọc một khối SSE: tên sự kiện và dữ liệu JSON của nó.
 * Khối không có `event:` hoặc `data:` không đọc được thì bỏ — bỏ một khối còn
 * hơn làm vỡ cả luồng vì một dòng lạ (ví dụ dòng `: keep-alive`).
 */
export function docKhoiSSE(khoi: string): { ten: string; du_lieu: unknown } | null {
  const ten = khoi.match(/^event: *(.*)$/m)?.[1]?.trim()
  if (!ten) return null
  const chu = khoi.match(/^data: *(.*)$/m)?.[1]
  if (chu === undefined) return null
  try { return { ten, du_lieu: JSON.parse(chu) } } catch { return null }
}

/**
 * Gộp các khối SSE thành câu trả lời và danh sách trạng thái.
 * Dùng được cho cả luồng đầy đủ lẫn từng mẩu, nên kiểm được không cần mạng.
 */
export function gopKhoi(khoi: string[], vao: KetQuaChat): KetQuaChat {
  for (const k of khoi) {
    const d = docKhoiSSE(k)
    if (!d) continue
    const o = (d.du_lieu ?? {}) as Record<string, unknown>

    if (d.ten === 'delta') {
      if (typeof o.text === 'string') vao.chu += o.text
      continue
    }
    const tt = typeof o.state === 'string' ? o.state : d.ten
    const cat = o.truncated === true
    if (cat) vao.biCat = true
    vao.trang_thai.push({
      trang_thai: tt,
      loi_nhan: typeof o.message === 'string' ? o.message : '',
      cat_bot: cat,
    })
  }
  return vao
}

/** Dịch vụ đã báo xong chưa, và có báo lỗi không. */
export function ketCuoc(kq: KetQuaChat): { xong: boolean; loi: string | null } {
  let xong = false
  let loi: string | null = null
  for (const t of kq.trang_thai) {
    if (t.trang_thai === 'done') xong = true
    if (t.trang_thai === 'error') loi = t.loi_nhan || 'Dịch vụ báo lỗi, không nói rõ.'
  }
  return { xong, loi }
}

export interface CauHinhAskChat {
  goc: string
  matKhau: string
  hanMs?: number
}

/** Chỉ cho gọi ra https, không cho trỏ vào mạng nội bộ. Như bên railway.ts. */
const IP_RIENG =
  /^(10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|fc|fd|fe80:)/i

export function kiemGoc(tho: string): { url: string } | { loi: string } {
  let u: URL
  try { u = new URL(tho) } catch { return { loi: 'Địa chỉ dịch vụ không hợp lệ.' } }
  const noiBo = u.hostname === 'localhost' || u.hostname === '127.0.0.1'
  if (u.protocol === 'http:' && !noiBo) {
    return { loi: 'Địa chỉ dịch vụ phải là https, trừ localhost khi kiểm thử.' }
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') {
    return { loi: `Không gọi giao thức ${u.protocol}` }
  }
  if (!noiBo && IP_RIENG.test(u.hostname)) return { loi: 'Không gọi địa chỉ nội bộ.' }
  // Bỏ dấu / cuối để ghép /api/chat không thành //api/chat.
  return { url: u.toString().replace(/\/+$/, '') }
}

/**
 * Gọi dịch vụ và đọc hết luồng.
 *
 * Trả về cả câu trả lời lẫn các trạng thái, kể cả khi dịch vụ báo lỗi giữa
 * chừng: phần đã viết được vẫn có ích để người đọc biết nó đang đi hướng nào.
 */
export async function goiAskChat(
  ch: CauHinhAskChat,
  tin: { role: string; content: string }[],
): Promise<KetQuaChat> {
  const kiem = kiemGoc(ch.goc)
  if ('loi' in kiem) throw new Error(kiem.loi)

  let r: Response
  try {
    r = await fetch(`${kiem.url}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-app-password': ch.matKhau },
      body: JSON.stringify({ messages: tin }),
      signal: AbortSignal.timeout(ch.hanMs ?? 180_000),
    })
  } catch (e) {
    throw new Error(`Không gọi được dịch vụ chat: ${e instanceof Error ? e.message : String(e)}`)
  }

  if (!r.ok) {
    const chu = await r.text()
    let ly = chu.slice(0, 200)
    try {
      const o = JSON.parse(chu) as { error?: unknown }
      if (typeof o.error === 'string') ly = o.error
    } catch { /* không phải JSON thì lấy nguyên */ }
    throw new Error(`Dịch vụ chat báo lỗi ${r.status}: ${ly}`)
  }
  if (!r.body) throw new Error('Dịch vụ chat không trả về luồng nào.')

  const kq: KetQuaChat = { chu: '', trang_thai: [], biCat: false }
  const doc = r.body.getReader()
  const giai = new TextDecoder()
  let dem = ''
  for (;;) {
    const { value, done } = await doc.read()
    if (done) break
    dem += giai.decode(value, { stream: true })
    const { khoi, con } = tachKhoiSSE(dem)
    dem = con
    gopKhoi(khoi, kq)
  }
  // Mẩu cuối có thể không kết thúc bằng dòng trống.
  if (dem.trim()) gopKhoi([dem], kq)

  const { xong, loi } = ketCuoc(kq)
  if (loi) throw new Error(`Dịch vụ chat báo lỗi: ${loi}`)
  if (!xong) throw new Error('Mất kết nối với dịch vụ chat giữa chừng.')
  if (!kq.chu.trim()) throw new Error('Dịch vụ chat không trả về chữ nào.')
  return kq
}

/**
 * Moi khối JSON ra khỏi câu trả lời dạng chữ.
 *
 * Model hay viết thêm "Đây là kết quả:" hoặc bọc trong ```json dù đã dặn.
 * Cắt từ dấu { đầu tiên tới dấu } cuối cùng. Không moi được thì ném
 * KHONG_KHOP_LUOC_DO, dùng lại đúng nhánh lỗi đã có.
 *
 * Chỉ nhận object. Một mảng cũng parse được nhưng không phải khuôn ý định, và
 * nếu để lọt thì bên gọi đọc ra tom_tat rỗng, y_dinh rỗng — người dùng thấy
 * agent im lặng không hiểu gì, thay vì thấy câu "không dựng được đúng khuôn".
 */
export function moiJSON(chu: string): Record<string, unknown> {
  const c = chu.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  const la = (x: unknown): x is Record<string, unknown> =>
    !!x && typeof x === 'object' && !Array.isArray(x)

  try { const o = JSON.parse(c); if (la(o)) return o } catch { /* thử cắt */ }
  const d = c.indexOf('{')
  const k = c.lastIndexOf('}')
  if (d >= 0 && k > d) {
    try { const o = JSON.parse(c.slice(d, k + 1)); if (la(o)) return o } catch { /* chịu */ }
  }
  throw new Error('KHONG_KHOP_LUOC_DO')
}

/**
 * Bước chuẩn này có bắt buộc phải có công cụ không.
 *
 * Dựa vào chính lời chuẩn, không dựa vào một danh sách mã bước chép tay: nạp
 * thêm skill mới là danh sách chép tay lạc hậu ngay, mà lạc hậu kiểu im lặng.
 *
 * Dấu hiệu lấy từ Luật cứng của công ty: *"cột Bằng chứng chỉ được trích
 * nguyên văn dữ liệu công cụ đã trả TRONG LƯỢT NÀY"*. Bước nào đòi thế mà model
 * không mở được trang thì nó chỉ còn một cách là bịa — tức là vi phạm đúng
 * điều chuẩn cấm. Nên phải từ chối chạy, chứ không chạy rồi hy vọng.
 */
export function canCongCu(noiDung: string): boolean {
  const c = noiDung.toLowerCase()
  return (
    c.includes('dữ liệu công cụ') ||
    c.includes('bằng chứng') ||
    c.includes('mã http') ||
    c.includes('robots.txt') ||
    c.includes('sitemap.xml')
  )
}
