/**
 * Kiểm phần đọc "tuần đầu tháng 12", "2 tuần đầu tháng 1"…
 *
 * Lỗi hại nhất ở đây là lệch ngày: lệch một ngày thì cả lô việc rơi sai
 * tuần, mà nhìn bảng việc không ai thấy ngay.
 *
 * Mốc dùng để kiểm: tháng 12/2026 — ngày 1 rơi vào THỨ BA.
 *   T2 07/12, 14/12, 21/12, 28/12 → các mốc đầu tuần: 1, 7, 14, 21, 28
 */
import {
  caThang, chonNam, docKhoangTuan, nhieuTuan, soNgayThang, thuTrongTuan, tuanCuaThang,
} from '../agent/khoangTuan'

let dau = 0, hong = 0
const la = (t: string, ok: boolean, ct = '') => {
  if (ok) { dau++; return }
  hong++; console.error(`HỎNG: ${t}${ct ? ' — ' + ct : ''}`)
}
const l = (k: { tu_ngay: string; den_ngay: string } | null) =>
  k ? `${k.tu_ngay}→${k.den_ngay}` : 'null'

// ------------------------------------------------------------- nền tảng
la('tháng 12 có 31 ngày', soNgayThang(2026, 12) === 31)
la('tháng 2/2027 có 28 ngày', soNgayThang(2027, 2) === 28)
la('tháng 2/2028 nhuận có 29 ngày', soNgayThang(2028, 2) === 29)
la('01/12/2026 là thứ Ba', thuTrongTuan(2026, 12, 1) === 2, String(thuTrongTuan(2026, 12, 1)))
la('07/12/2026 là thứ Hai', thuTrongTuan(2026, 12, 7) === 1)
la('06/12/2026 là Chủ nhật, trả 7', thuTrongTuan(2026, 12, 6) === 7)

// ------------------------------------------------------- tuần của tháng
{
  const t1 = tuanCuaThang(2026, 12, 1)
  la('tuần đầu tháng 12 là 01→06, KHÔNG lấn sang tháng 11',
     l(t1) === '2026-12-01→2026-12-06', l(t1))
  la('tuần 2 là 07→13', l(tuanCuaThang(2026, 12, 2)) === '2026-12-07→2026-12-13',
     l(tuanCuaThang(2026, 12, 2)))
  la('tuần 4 là 21→27', l(tuanCuaThang(2026, 12, 4)) === '2026-12-21→2026-12-27',
     l(tuanCuaThang(2026, 12, 4)))
  la('tuần cuối là 28→31, cắt đúng cuối tháng',
     l(tuanCuaThang(2026, 12, -1)) === '2026-12-28→2026-12-31',
     l(tuanCuaThang(2026, 12, -1)))
  la('tuần 5 cũng là tuần cuối', l(tuanCuaThang(2026, 12, 5)) === l(tuanCuaThang(2026, 12, -1)))
  la('tuần 6 không có thì trả null', tuanCuaThang(2026, 12, 6) === null)
  la('tuần 0 trả null', tuanCuaThang(2026, 12, 0) === null)
}
{
  // Tháng bắt đầu đúng thứ Hai: 02/2026? 01/02/2026 là Chủ nhật. Dùng 06/2026.
  la('tháng bắt đầu giữa tuần vẫn cắt gọn',
     tuanCuaThang(2027, 2, 1)?.tu_ngay === '2027-02-01')
}

// --------------------------------------------------------- nhiều tuần
la('2 tuần đầu tháng 12 là 01→13',
   l(nhieuTuan(2026, 12, 1, 2)) === '2026-12-01→2026-12-13', l(nhieuTuan(2026, 12, 1, 2)))
la('3 tuần đầu là 01→20', l(nhieuTuan(2026, 12, 1, 3)) === '2026-12-01→2026-12-20')
la('xin 9 tuần thì lấy tới hết tháng, KHÔNG tràn sang tháng sau',
   l(nhieuTuan(2026, 12, 1, 9)) === '2026-12-01→2026-12-31', l(nhieuTuan(2026, 12, 1, 9)))
la('cả tháng là 01→31', l(caThang(2026, 12)) === '2026-12-01→2026-12-31')

// ---------------------------------------------------------------- năm
la('tháng sau trong năm nay thì giữ năm nay', chonNam(12, '2026-12-24') === 2026)
la('tháng ĐÃ QUA thì hiểu là năm sau', chonNam(1, '2026-12-24') === 2027)
la('đúng tháng này thì giữ năm nay', chonNam(12, '2026-12-01') === 2026)
la('nói rõ năm thì theo năm đó', chonNam(1, '2026-12-24', 2026) === 2026)

// ------------------------------------------------------------- đọc câu
const d = (c: string) => l(docKhoangTuan(c, '2026-12-24'))
la('tuần đầu tháng 12', d('tạo việc tuần đầu tháng 12') === '2026-12-01→2026-12-06', d('tuần đầu tháng 12'))
la('tuần thứ 4 tháng 12', d('tuần thứ 4 tháng 12') === '2026-12-21→2026-12-27', d('tuần thứ 4 tháng 12'))
la('tuần cuối tháng 12', d('tuần cuối tháng 12') === '2026-12-28→2026-12-31', d('tuần cuối tháng 12'))
la('2 tuần đầu tháng 1 → sang năm 2027',
   d('2 tuần đầu tháng 1') === '2027-01-01→2027-01-10', d('2 tuần đầu tháng 1'))
la('hai tuần đầu tháng 1, viết bằng chữ',
   d('hai tuần đầu tháng 1') === d('2 tuần đầu tháng 1'))
la('nói rõ năm thì theo năm đó',
   d('2 tuần đầu tháng 1/2026') === '2026-01-01→2026-01-11', d('2 tuần đầu tháng 1/2026'))
la('cả tháng 12', d('làm cả tháng 12') === '2026-12-01→2026-12-31', d('cả tháng 12'))
la('trong tháng 12', d('trong tháng 12') === '2026-12-01→2026-12-31')

// --------------------------------------- không nhận nhầm thứ không phải
la('câu không nói khoảng thì trả null', docKhoangTuan('viết 3 bài', '2026-12-24') === null)
la('"hạn 5 tháng 12" là MỘT NGÀY, không phải cả tháng',
   docKhoangTuan('hạn 5 tháng 12', '2026-12-24') === null,
   d('hạn 5 tháng 12'))
la('tháng 13 thì không nhận', docKhoangTuan('tuần đầu tháng 13', '2026-12-24') === null)
la('tháng 0 thì không nhận', docKhoangTuan('tuần đầu tháng 0', '2026-12-24') === null)

console.log(`\nkhoangTuan: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)

// ------------------------------------------------- gõ KHÔNG DẤU vẫn hiểu
la('tuan dau thang 12 (không dấu)',
   d('tao viec tuan dau thang 12') === '2026-12-01→2026-12-06', d('tuan dau thang 12'))
la('2 tuan dau thang 1 (không dấu)',
   d('2 tuan dau thang 1') === '2027-01-01→2027-01-10', d('2 tuan dau thang 1'))
la('tuan cuoi thang 12 (không dấu)',
   d('tuan cuoi thang 12') === '2026-12-28→2026-12-31', d('tuan cuoi thang 12'))
la('ca thang 12 (không dấu)', d('ca thang 12') === '2026-12-01→2026-12-31')
la('tuan thu 4 thang 12 (không dấu)',
   d('tuan thu 4 thang 12') === '2026-12-21→2026-12-27', d('tuan thu 4 thang 12'))
la('có dấu và không dấu ra CÙNG kết quả',
   d('tuần đầu tháng 12') === d('tuan dau thang 12'))
la('"han 5 thang 12" không dấu cũng không nhận nhầm',
   docKhoangTuan('han 5 thang 12', '2026-12-24') === null, d('han 5 thang 12'))

console.log(`khoangTuan (không dấu): ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)
