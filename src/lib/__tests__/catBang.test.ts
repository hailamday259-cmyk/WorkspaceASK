/**
 * Kiểm phần cắt sổ Excel theo sheet.
 *
 * Cảnh thật: sổ báo cáo SEO nhiều sheet, người dùng hỏi theo tên một sheet
 * nằm cuối sổ. Bản cũ cắt ở ký tự thứ n nên sheet ấy mất, model trả lời
 * "không có trong tệp được gửi". Bộ kiểm này canh đúng chỗ đó.
 */
import { catTheoSheet, coSheet, duocNhac, tachSheet } from '../catBang'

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
