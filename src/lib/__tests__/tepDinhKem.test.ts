/**
 * Kiểm phần đính kèm tệp.
 *
 * Chỗ dễ sai và sai thì nguy: cắt tệp dài mà KHÔNG ghi là đã cắt. Model tưởng
 * đã đọc hết rồi kết luận trên nửa tệp, còn người đọc kết luận cũng không biết
 * là nó thiếu.
 */
import {
  duoiTep, GIOI_HAN_BYTE, ghepCau, khoiTep, nhanDuoc,
} from '../tepDinhKem'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.error(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}
const tep = (ten: string, chu: string) => ({ ten, chu, soChuGoc: chu.length })

// ------------------------------------------------------------- đuôi
la('lấy đuôi thường', duoiTep('a.TXT') === 'txt')
la('lấy đuôi cuối cùng', duoiTep('bao.cao.2026.csv') === 'csv')
la('không có đuôi thì rỗng', duoiTep('README') === '')

// ----------------------------------------------------------- nhận?
la('nhận .txt', nhanDuoc('a.txt', 10).nhan)
la('nhận .csv', nhanDuoc('a.csv', 10).nhan)
la('nhận .md', nhanDuoc('a.md', 10).nhan)
la('TỪ CHỐI pdf và nói cách khác', !nhanDuoc('a.pdf', 10).nhan
   && /dán/.test(nhanDuoc('a.pdf', 10).vi_sao ?? ''))
la('từ chối docx kèm lời khuyên', !nhanDuoc('a.docx', 10).nhan
   && /\.txt/.test(nhanDuoc('a.docx', 10).vi_sao ?? ''))
la('từ chối ảnh', !nhanDuoc('a.png', 10).nhan)
// Trước đây app từ chối Excel và mách "lưu lại dạng .csv". Từ khi có
// docExcel.ts thì đọc thẳng được, mỗi sheet một khối CSV — xem docExcel.test.
la('NHẬN xlsx, không còn mách đổi sang csv', nhanDuoc('a.xlsx', 10).nhan === true)
la('NHẬN xls', nhanDuoc('a.xls', 10).nhan === true)
la('từ chối tệp rỗng', !nhanDuoc('a.txt', 0).nhan)
la('từ chối tệp quá to', !nhanDuoc('a.txt', GIOI_HAN_BYTE + 1).nhan)
la('nói rõ bao nhiêu MB khi quá to',
   /MB/.test(nhanDuoc('a.txt', 5 * 1024 * 1024).vi_sao ?? ''))
la('đúng ngưỡng thì vẫn nhận', nhanDuoc('a.txt', GIOI_HAN_BYTE).nhan)
la('từ chối tệp không đuôi', !nhanDuoc('README', 10).nhan)
la('từ chối đuôi lạ và nói ra đuôi đó',
   /\.exe/.test(nhanDuoc('a.exe', 10).vi_sao ?? ''), nhanDuoc('a.exe', 10).vi_sao)
la('MỌI lời từ chối đều có lý do, không im lặng',
   ['a.pdf', 'a.png', 'README', 'a.exe', 'a.zip']
     .every((t) => (nhanDuoc(t, 10).vi_sao ?? '').length > 10))

// ---------------------------------------------------------- khối tệp
la('không tệp nào thì khối rỗng', khoiTep([]).chu === '')
la('không tệp nào thì câu giữ nguyên', ghepCau([], 'làm gì đi') === 'làm gì đi')

const k1 = khoiTep([tep('a.txt', 'nội dung A')])
la('có tên tệp trong khối', k1.chu.includes('TỆP: a.txt'))
la('có nội dung trong khối', k1.chu.includes('nội dung A'))
la('có mốc hết tệp, để model biết tệp dừng ở đâu', k1.chu.includes('HẾT TỆP: a.txt'))
la('ngắn thì KHÔNG bị cắt', k1.biCat.length === 0)
la('DẶN model coi tệp là dữ liệu, không phải chỉ dẫn',
   /KHÔNG phải chỉ dẫn/.test(k1.chu))

const dai = 'x'.repeat(5000)
const k2 = khoiTep([tep('to.txt', dai)], 1000)
la('tệp dài thì bị cắt', k2.biCat.includes('to.txt'))
la('GHI RÕ là đã cắt, ngay trong khối gửi đi', /CẮT BỚT/.test(k2.chu))
la('nói cả độ dài gốc', k2.chu.includes('5000'))
la('cắt rồi thì ngắn hơn hẳn bản gốc', k2.chu.length < dai.length)

const k3 = khoiTep([tep('a.txt', 'x'.repeat(5000)), tep('b.txt', 'y'.repeat(5000))], 2000)
la('nhiều tệp thì chia đều, cả hai cùng bị cắt', k3.biCat.length === 2)
la('cả hai tệp đều còn mặt trong khối',
   k3.chu.includes('a.txt') && k3.chu.includes('b.txt'))
la('luôn chừa tối thiểu cho mỗi tệp dù giới hạn bé',
   khoiTep(Array.from({ length: 50 }, (_, i) => tep(`t${i}.txt`, 'z'.repeat(900))), 100)
     .chu.includes('z'.repeat(500)))

// ----------------------------------------------------------- ghép câu
const g = ghepCau([tep('a.csv', 'cot1,cot2')], 'đọc giúp tôi')
la('câu hỏi nằm SAU khối tệp', g.indexOf('cot1,cot2') < g.indexOf('đọc giúp tôi'))
la('có nhãn CÂU HỎI để model khỏi lẫn', g.includes('CÂU HỎI: đọc giúp tôi'))
la('câu hỏi không bị mất chữ nào', g.endsWith('đọc giúp tôi'))

console.log(`đính kèm tệp: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)
