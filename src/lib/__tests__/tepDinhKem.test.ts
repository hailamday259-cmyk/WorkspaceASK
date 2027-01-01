/**
 * Kiểm phần đính kèm tệp.
 *
 * Chỗ dễ sai và sai thì nguy: cắt tệp dài mà KHÔNG ghi là đã cắt. Model tưởng
 * đã đọc hết rồi kết luận trên nửa tệp, còn người đọc kết luận cũng không biết
 * là nó thiếu.
 */
import {
  duoiTep, GIOI_HAN_BYTE, ghepCau, khoiTep, loaiGui, nhanDuoc, quaModel, sangB64,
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
// Trước đây app từ chối PDF và ảnh, mách "bôi đen rồi dán vào ô chat". Từ
// khi có hàm Edge doc-tep thì Gemini rút chữ hộ — kể cả PDF scan. Xem phần
// cuối tệp này và supabase/tests/doc_tep.ts.
la('NHẬN pdf, không còn mách dán tay', nhanDuoc('a.pdf', 10).nhan === true)
la('từ chối docx kèm lời khuyên', !nhanDuoc('a.docx', 10).nhan
   && /\.txt/.test(nhanDuoc('a.docx', 10).vi_sao ?? ''))
la('NHẬN ảnh png', nhanDuoc('a.png', 10).nhan === true)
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
   ['a.docx', 'a.gif', 'README', 'a.exe', 'a.zip']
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

// --------------------------------------------- PDF và ảnh qua Gemini
la('PDF được nhận, không còn chặn ở cổng', nhanDuoc('hop-dong.pdf', 1000).nhan)
la('ảnh png được nhận', nhanDuoc('bang-gia.png', 1000).nhan)
la('PDF phải đi qua model, không đọc thẳng ở trình duyệt', quaModel('a.pdf'))
la('ảnh jpg cũng vậy', quaModel('a.JPG'))
la('csv thì KHÔNG qua model, đọc thẳng cho nhanh và khỏi tốn token',
   !quaModel('a.csv'))
la('xlsx cũng đọc thẳng', !quaModel('a.xlsx'))

la('Word vẫn bị chặn, kèm lời khuyên', !nhanDuoc('a.docx', 10).nhan)
la('GIF vẫn bị chặn vì Gemini không nhận, và nói rõ đổi sang png',
   /png/.test(nhanDuoc('a.gif', 10).vi_sao ?? ''))
la('PDF quá 2 MB vẫn bị chặn TRƯỚC khi gửi đi',
   !nhanDuoc('to.pdf', GIOI_HAN_BYTE + 1).nhan)

la('kiểu MIME suy từ đuôi, không tin file.type',
   loaiGui('a.pdf') === 'application/pdf' && loaiGui('a.jpg') === 'image/jpeg')
la('đuôi lạ thì không có kiểu nào', loaiGui('a.txt') === '')

// Đi từng khúc chứ không trải cả mảng vào đối số: 2 MB là tràn ngăn xếp,
// mà nó tràn êm bằng một câu lỗi chẳng liên quan gì tới tệp.
const to = new Uint8Array(300_000).fill(65)
la('đổi được mảng lớn sang base64 mà không tràn ngăn xếp',
   sangB64(to.buffer) === btoa('A'.repeat(300_000)))
la('base64 của chuỗi ngắn đúng từng ký tự',
   sangB64(new TextEncoder().encode('abc').buffer) === btoa('abc'))

console.log(`đính kèm tệp: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)
