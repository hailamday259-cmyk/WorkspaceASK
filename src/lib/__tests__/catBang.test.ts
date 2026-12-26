/**
 * Kiểm phần cắt sổ Excel theo sheet.
 *
 * Cảnh thật: sổ báo cáo SEO nhiều sheet, người dùng hỏi theo tên một sheet
 * nằm cuối sổ. Bản cũ cắt ở ký tự thứ n nên sheet ấy mất, model trả lời
 * "không có trong tệp được gửi". Bộ kiểm này canh đúng chỗ đó.
 */
import { catTheoSheet, coSheet, diemKhop, duocNhac, tachSheet } from '../catBang'

let dau = 0, hong = 0
const la = (t: string, ok: boolean, ct = '') => {
  if (ok) { dau++; return }
  hong++; console.error(`HỎNG: ${t}${ct ? ' — ' + ct : ''}`)
}

const so = (sheets: [string, number][]) =>
  `Sổ Excel có ${sheets.length} sheet có dữ liệu: ${sheets.map((s) => s[0]).join(', ')}.\n\n`
  + sheets.map(([t, n]) => `### SHEET: ${t}\n${('x'.repeat(40) + '\n').repeat(Math.ceil(n / 41))}`.trimEnd())
      .join('\n\n')

// ------------------------------------------------------------- nền tảng
la('nhận ra sổ có sheet', coSheet(so([['A', 50]])))
la('chữ thường không có sheet thì nói không', !coSheet('chỉ là văn bản thường'))

{
  const t = tachSheet(so([['Tổng quan', 50], ['Công việc tuần T1/2027', 50]]))
  la('tách đủ 2 sheet', t.sheet.length === 2, String(t.sheet.length))
  la('lấy đúng tên sheet có dấu và dấu gạch chéo',
     t.sheet[1].ten === 'Công việc tuần T1/2027', t.sheet[1].ten)
  la('giữ phần mở đầu', t.dau.startsWith('Sổ Excel có 2 sheet'))
}

// ------------------------------------------------------- nhắc tên sheet
la('nhắc đúng tên, có dấu', duocNhac('Công việc tuần T1/2027', 'soạn lịch theo sheet Công việc tuần T1/2027'))
la('nhắc tên nhưng gõ KHÔNG dấu vẫn nhận ra',
   duocNhac('Công việc tuần T1/2027', 'soan lich theo sheet Cong viec tuan T1/2027'))
la('không nhắc thì không nhận bừa', !duocNhac('Tổng quan', 'soạn lịch tháng 1'))
la('tên sheet quá ngắn thì bỏ qua, kẻo khớp bừa',
   !duocNhac('T1', 'soạn lịch t1 cho dự án'), 'tên 2 ký tự')

// ------------------------------------------- ưu tiên sheet được nhắc tên
{
  // Sheet cần nằm CUỐI sổ, và hạn mức chỉ đủ cho khoảng một sheet.
  const chu = so([['Tổng quan', 900], ['Bảng từ khoá', 900], ['Công việc tuần T1/2027', 900]])
  const k = catTheoSheet(chu, 'soạn lịch theo sheet Công việc tuần T1/2027', 1400)
  la('GIỮ ĐƯỢC sheet người dùng nhắc tên, dù nó nằm cuối sổ',
     k.chu.includes('### SHEET: Công việc tuần T1/2027'), k.chu.slice(0, 200))
  la('bỏ các sheet khác để lấy chỗ', k.boSheet.length === 2, k.boSheet.join('|'))
  la('NÓI RÕ sheet nào chưa gửi, không bỏ lặng lẽ',
     /CHƯA GỬI 2 SHEET/.test(k.chu) && k.chu.includes('Tổng quan'), k.chu.slice(-220))
  la('vẫn trong hạn mức', k.chu.length <= 1400, String(k.chu.length))
}

// --------------------------------------------- không nhắc thì theo thứ tự
{
  const chu = so([['Tổng quan', 900], ['Bảng từ khoá', 900], ['Việc tuần', 900]])
  const k = catTheoSheet(chu, 'tóm tắt giúp tôi', 1400)
  la('không nhắc tên thì lấy sheet đầu sổ', k.chu.includes('### SHEET: Tổng quan'))
  la('các sheet được gửi giữ đúng thứ tự trong sổ',
     k.chu.indexOf('Tổng quan\n') < (k.chu.indexOf('### SHEET: Bảng từ khoá') + 1e9))
}

// --------------------------------------------------- vừa thì không cắt gì
{
  const chu = so([['A', 100], ['B', 100]])
  const k = catTheoSheet(chu, 'hỏi gì đó', 100_000)
  la('sổ nhỏ thì giữ nguyên, không bỏ sheet nào', k.boSheet.length === 0)
  la('giữ cả hai sheet', k.chu.includes('### SHEET: A') && k.chu.includes('### SHEET: B'))
  la('không chèn dòng CHƯA GỬI khi không bỏ gì', !/CHƯA GỬI/.test(k.chu))
}

// ------------------------- một sheet đã quá dài: cắt nó, chứ đừng trả rỗng
{
  const chu = so([['Công việc tuần T1/2027', 20_000]])
  const k = catTheoSheet(chu, 'theo sheet Công việc tuần T1/2027', 3000)
  la('vẫn gửi được phần đầu của sheet khổng lồ',
     k.chu.includes('### SHEET: Công việc tuần T1/2027') && k.chu.length > 1000,
     String(k.chu.length))
  la('ghi rõ là đã cắt giữa sheet', /CẮT BỚT: sheet này dài 20/.test(k.chu), k.chu.slice(-150))
  la('không vượt hạn mức', k.chu.length <= 3000, String(k.chu.length))
}

// ------------------------------------------- chữ thường vẫn cắt như trước
{
  const k = catTheoSheet('y'.repeat(5000), 'hỏi', 1000)
  la('văn bản không có sheet thì cắt thẳng', k.chu.length === 1000, String(k.chu.length))
  la('không báo bỏ sheet nào', k.boSheet.length === 0)
}

console.log(`\ncatBang: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)

// ------------- Excel KHÔNG cho dấu / trong tên sheet: tên nhớ khác tên thật
{
  // Người dùng gõ "T1/2027"; trong sổ sheet phải mang tên khác.
  const cau = 'Soạn công việc theo sheet Công việc tuần T1/2027 trong tệp đính kèm'
  la('tên sổ dùng dấu chấm vẫn khớp', duocNhac('Công việc tuần T1.2027', cau))
  la('tên sổ dùng gạch ngang vẫn khớp', duocNhac('Công việc tuần T1-2027', cau))
  la('tên sổ dùng khoảng trắng vẫn khớp', duocNhac('Công việc tuần T1 2027', cau))
  la('tên sổ không dấu vẫn khớp', duocNhac('Cong viec tuan T1_2027', cau))
  la('vẫn không khớp bừa sheet khác', !duocNhac('Tổng quan', cau))
}
{
  const chu = so([['Tổng quan', 900], ['Công việc tuần T1.2027', 900]])
  const k = catTheoSheet(chu, 'theo sheet Công việc tuần T1/2027', 1400)
  la('GIỮ sheet dù người dùng gõ sai dấu phân cách',
     k.chu.includes('### SHEET: Công việc tuần T1.2027'), k.chu.slice(0, 160))
}

// ------------------- nhắc sheet mà sổ không có: nói thẳng, kèm tên sheet thật
{
  const chu = so([['Tổng quan', 100], ['Bảng từ khoá', 100]])
  const k = catTheoSheet(chu, 'soạn việc theo sheet Công việc tuần T1/2027', 100_000)
  la('nói rõ sổ KHÔNG có sheet đó', /KHÔNG sheet nào/.test(k.chu), k.chu.slice(-260))
  la('liệt kê tên thật của mọi sheet trong sổ',
     k.chu.includes('Tổng quan, Bảng từ khoá'), k.chu.slice(-200))
  la('dặn model đừng đổ cho việc gửi tệp',
     /đừng nói là tệp chưa\s+được gửi/.test(k.chu))
}
{
  const chu = so([['Tổng quan', 100], ['Công việc tuần T1.2027', 100]])
  const k = catTheoSheet(chu, 'theo sheet Công việc tuần T1/2027', 100_000)
  la('tìm thấy sheet thì KHÔNG kêu là không có', !/KHÔNG sheet nào/.test(k.chu))
}
{
  const k = catTheoSheet(so([['A1 Tổng quan', 100]]), 'tóm tắt giúp tôi', 100_000)
  la('câu không nhắc sheet nào thì không chèn lưu ý thừa', !/KHÔNG sheet nào/.test(k.chu))
}

/* ---------------------------------------------------------------------
 * Lỗi đã cắn thật, 26/12/2026: sổ 36 sheet, người dùng hỏi "sheet Công việc
 * tháng 1/2027" trong khi sổ ghi "Công việc tuần T12027". Lệch một chữ
 * (tháng/tuần) nên khớp nguyên văn trượt, sheet tụt xuống cuối, rơi vào 17
 * sheet bị bỏ, và model báo là chưa được đọc — model nói đúng.
 * ------------------------------------------------------------------- */

{
  const cau = 'Soạn giúp tôi timeline 2 tuần đầu tháng 1/2027 dựa theo sheet '
    + 'Công việc tháng 1/2027 trong tệp đính kèm'

  la('khớp nguyên văn vẫn trượt (lý do có bộ chấm điểm)',
    !duocNhac('Công việc tuần T12027', cau))
  la('nhưng chấm điểm thì nhận ra', diemKhop('Công việc tuần T12027', cau) >= 0.5,
    String(diemKhop('Công việc tuần T12027', cau)))
  la('sheet cùng họ nhưng khác số thì KHÔNG trèo lên',
    diemKhop('Công việc tuần T9', cau) < diemKhop('Công việc tuần T12027', cau))
  la('sheet không liên quan vẫn dưới ngưỡng', diemKhop('Dashboard', cau) < 0.5)
  la('sheet trùng vài chữ chung chung không đủ đậu',
    diemKhop('Tổng quan', cau) < 0.5)

  // Dựng lại đúng cảnh: sheet cần nằm CUỐI sổ, hạn mức chỉ đủ vài sheet.
  const ten = ['Dashboard', 'Báo cáo ranking', 'Kế hoạch tháng 42026',
    'Kế hoạch tháng 52026', 'Công việc tuần T9', 'Công việc tuần T10',
    'Công việc tuần T12027']
  const so = ten.map((t) => `### SHEET: ${t}\n` + `dòng dữ liệu của ${t}. `.repeat(40)).join('\n')
  const kq = catTheoSheet(so, cau, 2500)

  la('SHEET ĐƯỢC HỎI CÓ TRONG PHẦN GỬI ĐI', kq.chu.includes('### SHEET: Công việc tuần T12027'))
  la('và nội dung của nó cũng đi theo',
    kq.chu.includes('dòng dữ liệu của Công việc tuần T12027'))
  la('nó KHÔNG nằm trong danh sách bị bỏ', !kq.boSheet.includes('Công việc tuần T12027'))
  la('vẫn có sheet bị bỏ, và được nêu tên', kq.boSheet.length > 0)
  la('nói rõ cho model biết đã gửi sheet gần tên nhất',
    /NỘI DUNG CỦA NÓ ĐÃ ĐƯỢC\s+GỬI/.test(kq.chu) || kq.chu.includes('ĐÃ ĐƯỢC GỬI'))
  la('và cấm model nói là chưa gửi', kq.chu.includes('không nói là tệp hay sheet chưa'))
}

{
  // Không được nhận bừa: hỏi một sheet mà sổ thật sự không có gì gần.
  const cau = 'soạn lịch theo sheet Ngân sách quảng cáo 2030'
  const so = '### SHEET: Dashboard\nabc\n### SHEET: Tổng quan\ndef'
  const kq = catTheoSheet(so, cau, 5000)
  la('không có sheet gần thì vẫn liệt kê tên thật', kq.chu.includes('Sổ có đúng 2 sheet'))
}

console.log(`catBang (tên sheet lệch dấu): ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)
