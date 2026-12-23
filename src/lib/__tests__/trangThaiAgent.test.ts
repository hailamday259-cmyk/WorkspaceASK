/**
 * Kiểm dòng trạng thái máy agent ở chân thanh bên.
 *
 * Lỗi nguy nhất ở đây là NÓI SAI: báo "đã nối" khi câu mới chỉ chạy qua bộ
 * luật trong trình duyệt. Người dùng sẽ tưởng model đang làm việc.
 */
import {
  cauTrangThai, docTrangThai, ghiNhanHong, ghiNhanNoi, khiNao, nghoTrangThai,
} from '../trangThaiAgent'

let dau = 0, hong = 0
const la = (t: string, ok: boolean, ct = '') => {
  if (ok) { dau++; return }
  hong++; console.error(`HỎNG: ${t}${ct ? ' — ' + ct : ''}`)
}

// Kho giả, vì node không có localStorage.
const kho = new Map<string, string>()
;(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => kho.get(k) ?? null,
  setItem: (k: string, v: string) => { kho.set(k, v) },
  removeItem: (k: string) => { kho.delete(k) },
  clear: () => kho.clear(),
  key: () => null,
  length: 0,
} as unknown as Storage

// ------------------------------------------------------- chưa thử lần nào
la('chưa thử thì trang là chua_thu', docTrangThai().trang === 'chua_thu')
{
  const n = cauTrangThai(docTrangThai())
  la('chữ nói CHƯA THỬ, không nói chưa nối', /chưa thử/i.test(n.chu), n.chu)
  la('chấm xám', n.mau.includes('zinc'))
  la('mách người dùng bấm Thử kết nối', /Thử kết nối/.test(n.nhac))
}

// ------------------------------------------------------------- nối được
{
  ghiNhanNoi('gpt-4o-mini')
  const t = docTrangThai()
  la('nhớ là đã nối', t.trang === 'noi')
  la('nhớ model', t.moHinh === 'gpt-4o-mini')
  la('nhớ thời điểm', typeof t.luc === 'string' && !Number.isNaN(Date.parse(t.luc!)))
  la('không giữ lý do hỏng cũ', t.lyDo === null)
  const n = cauTrangThai(t)
  la('chữ nói ĐÃ NỐI', /đã nối/i.test(n.chu), n.chu)
  la('chữ KHÔNG còn chữ "chưa"', !/chưa/i.test(n.chu), n.chu)
  la('chấm xanh', n.mau.includes('emerald'))
  la('kèm giờ, để biết tin cũ hay mới', /\d{2}:\d{2}/.test(n.chu), n.chu)
  la('chú thích ghi model', /gpt-4o-mini/.test(n.nhac), n.nhac)
  la('chú thích nói rõ là LẦN GỌI GẦN NHẤT, không hứa hiện tại',
     /gần nhất/.test(n.nhac), n.nhac)
}

// --------------------------------------------------------------- hỏng
{
  ghiNhanHong('Không với tới hàm agent.')
  const t = docTrangThai()
  la('nhớ là hỏng', t.trang === 'hong')
  la('nhớ lý do nguyên văn', t.lyDo === 'Không với tới hàm agent.')
  la('bỏ model cũ, không để sót', t.moHinh === null)
  const n = cauTrangThai(t)
  la('chữ nói KHÔNG NỐI ĐƯỢC', /không nối được/i.test(n.chu), n.chu)
  la('chấm đỏ', n.mau.includes('rose'))
  la('chú thích nêu lý do', /Không với tới hàm agent\./.test(n.nhac))
}

// ------------------------------------- hỏng rồi nối lại thì phải đổi ngay
{
  ghiNhanNoi(null)
  const n = cauTrangThai(docTrangThai())
  la('nối lại thì hết báo đỏ', /đã nối/i.test(n.chu), n.chu)
  la('không model thì không ghi bừa tên model', !/model /.test(n.nhac), n.nhac)
}

// --------------------------------------------------------- loa báo đổi
{
  const thay: string[] = []
  const thoi = nghoTrangThai((t) => thay.push(t.trang))
  ghiNhanHong('x')
  ghiNhanNoi('m')
  thoi()
  ghiNhanHong('y')
  la('người nghe nhận đủ hai lần đổi', thay.length === 2, JSON.stringify(thay))
  la('đúng thứ tự', thay[0] === 'hong' && thay[1] === 'noi')
  la('thôi nghe rồi thì không nhận nữa', thay.length === 2)
}
{
  // Một người nghe ném lỗi không được chặn người sau.
  const nhan: string[] = []
  const a = nghoTrangThai(() => { throw new Error('vỡ') })
  const b = nghoTrangThai(() => nhan.push('b'))
  ghiNhanNoi('z')
  a(); b()
  la('người nghe hỏng KHÔNG kéo người khác theo', nhan.length === 1)
}

// ---------------------------------------------------------- kho hỏng
{
  kho.set('ask_trang_thai_agent', 'không phải json')
  la('kho hỏng thì coi như chưa thử, KHÔNG ném lỗi',
     docTrangThai().trang === 'chua_thu')
  kho.set('ask_trang_thai_agent', JSON.stringify({ trang: 'bậy bạ' }))
  la('trang lạ thì cũng coi như chưa thử', docTrangThai().trang === 'chua_thu')
}

// ------------------------------------------------------------- khi nào
la('không có mốc thì trả chuỗi rỗng', khiNao(null) === '')
la('mốc hỏng thì trả chuỗi rỗng', khiNao('không phải ngày') === '')
{
  const nay = new Date(); nay.setHours(9, 5, 0, 0)
  la('cùng ngày thì chỉ hiện giờ phút', khiNao(nay.toISOString()) === '09:05',
     khiNao(nay.toISOString()))
  const cu = new Date('2026-03-02T14:30:00')
  la('khác ngày thì kèm ngày tháng', /14:30 02\/03/.test(khiNao(cu.toISOString())),
     khiNao(cu.toISOString()))
}

console.log(`\ntrangThaiAgent: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)
