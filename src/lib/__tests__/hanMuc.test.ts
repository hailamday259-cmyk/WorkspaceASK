/**
 * Kiểm phần đọc hạn mức OpenAI từ header.
 *
 * Hai chỗ sai thầm lặng, và cả hai đều sai theo kiểu "nhìn vẫn hợp lý":
 *   1. "500ms" đọc nhầm thành 500 phút — sai gấp 60 nghìn lần.
 *   2. Số đọc từ mười phút trước vẽ ra như số hiện tại. Hạn mức hồi theo cửa
 *      sổ ngắn, nên đó là dựng lại cái đồng hồ bịa, chỉ khác là bịa bằng dữ
 *      liệu thật đã hết hạn.
 */
import {
  coSo, cuRoi, docGiay, docHeader, docSo, nhanHoi, phanTramDaDung, TRONG_RONG,
} from '../hanMuc'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.error(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}

// ------------------------------------------------------------- đọc số
la('đọc số thường', docSo('150000') === 150000)
la('số có khoảng trắng', docSo('  59 ') === 59)
la('số 0 là 0, không phải null', docSo('0') === 0)
la('chữ thì null', docSo('nhiều') === null)
la('số âm thì null', docSo('-5') === null)
la('số lẻ thì null', docSo('1.5') === null)
la('thiếu header thì null', docSo(undefined) === null)

// ------------------------------------------------- đọc khoảng thời gian
la('1s', docGiay('1s') === 1)
la('6m0s', docGiay('6m0s') === 360)
la('BẪY: 500ms là nửa giây, KHÔNG phải 500 phút', docGiay('500ms') === 0.5)
la('60ms không thành 1 giờ', docGiay('60ms') === 0.06)
la('2h', docGiay('2h') === 7200)
la('1d', docGiay('1d') === 86400)
la('ghép nhiều mẩu', docGiay('1h30m') === 5400)
la('ghép đủ bốn mẩu', docGiay('1d2h3m4s') === 86400 + 7200 + 180 + 4)
la('số trần coi là giây', docGiay('45') === 45)
la('số lẻ trần', docGiay('0.5') === 0.5)
la('chữ hoa vẫn đọc', docGiay('6M0S') === 360)
la('rỗng thì null', docGiay('') === null)
la('chữ lạ thì null, KHÔNG đoán bừa', docGiay('một lát') === null)
la('có đuôi lạ thì null', docGiay('6m0s nữa') === null)
la('có đầu lạ thì null', docGiay('khoảng 6m') === null)

// --------------------------------------------------------- đọc cả cụm
const H: Record<string, string> = {
  'x-ratelimit-limit-requests': '60',
  'x-ratelimit-remaining-requests': '59',
  'x-ratelimit-reset-requests': '1s',
  'x-ratelimit-limit-tokens': '150000',
  'x-ratelimit-remaining-tokens': '149984',
  'x-ratelimit-reset-tokens': '6m0s',
}
const h = docHeader((t) => H[t] ?? null)
la('đọc đủ sáu header', h.tongLuot === 60 && h.conLuot === 59 && h.hoiLuotGiay === 1
   && h.tongToken === 150000 && h.conToken === 149984 && h.hoiTokenGiay === 360)
la('có số thì coSo true', coSo(h))
la('không header nào thì rỗng', !coSo(docHeader(() => null)))
la('thiếu vài header vẫn lấy được phần còn lại',
   docHeader((t) => (t === 'x-ratelimit-remaining-tokens' ? '100' : null)).conToken === 100)
la('TRỐNG_RỖNG đúng là rỗng', !coSo(TRONG_RONG))

// ------------------------------------------------------------ phần trăm
la('dùng 1/60 lượt là 2%', phanTramDaDung(59, 60) === 2)
la('chưa dùng gì là 0%', phanTramDaDung(60, 60) === 0)
la('hết sạch là 100%', phanTramDaDung(0, 60) === 100)
la('thiếu số thì null, KHÔNG vẽ 0%', phanTramDaDung(null, 60) === null)
la('thiếu tổng thì null', phanTramDaDung(10, null) === null)
la('tổng 0 thì null chứ không chia cho 0', phanTramDaDung(0, 0) === null)

// ------------------------------- BẪY CHÍNH: số cũ không nói được gì về bây giờ
const luc = new Date('2026-12-23T10:00:00Z')
la('vừa đọc xong thì còn dùng được',
   !cuRoi(h, luc, new Date('2026-12-23T10:00:30Z')))
la('quá cửa sổ 6 phút thì là số cũ',
   cuRoi(h, luc, new Date('2026-12-23T10:07:00Z')))
la('ngay trong cửa sổ thì chưa cũ',
   !cuRoi(h, luc, new Date('2026-12-23T10:05:00Z')))
la('không có mốc hồi thì lấy 60 giây',
   cuRoi(TRONG_RONG, luc, new Date('2026-12-23T10:01:30Z')))
la('không có mốc hồi, trong 60 giây thì chưa cũ',
   !cuRoi(TRONG_RONG, luc, new Date('2026-12-23T10:00:30Z')))
la('mười phút sau thì chắc chắn cũ',
   cuRoi(h, luc, new Date('2026-12-23T10:10:00Z')))

// ------------------------------------------------------------- nhãn hồi
la('dưới 1 giây', nhanHoi(0.5) === 'dưới 1 giây')
la('giây', nhanHoi(45) === '45 giây')
la('phút', nhanHoi(360) === '6 phút')
la('giờ', nhanHoi(7200) === '2.0 giờ')
la('không có thì rỗng', nhanHoi(null) === '')

console.log(`\nhạn mức: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)
