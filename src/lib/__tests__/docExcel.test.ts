/**
 * Kiểm phần đọc Excel.
 *
 * Dựng sổ THẬT bằng chính thư viện rồi đọc lại, chứ không giả lập — nếu thư
 * viện đổi cách làm việc thì bộ kiểm phải hỏng, chứ không phải im lặng qua.
 *
 * Chỗ dễ sai mà hại: sổ nhiều sheet nhưng chỉ đọc sheet đầu, rồi không nói gì.
 * Model kết luận trên một phần dữ liệu, người đọc kết luận cũng không biết là
 * nó thiếu.
 */
import * as XLSX from 'xlsx'
import { docExcel, laExcel } from '../docExcel'
import { duoiTep, nhanDuoc } from '../tepDinhKem'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.error(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}

function soSach(sheets: Record<string, string[][]>): ArrayBuffer {
  const so = XLSX.utils.book_new()
  for (const [ten, hang] of Object.entries(sheets)) {
    XLSX.utils.book_append_sheet(so, XLSX.utils.aoa_to_sheet(hang), ten)
  }
  // type:'array' trả thẳng ArrayBuffer, không phải Uint8Array.
  return XLSX.write(so, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
}

// ------------------------------------------------------- một sheet thường
{
  const k = docExcel(soSach({ 'Thang 1': [
    ['Tu khoa', 'Luong tim', 'Thu hang'],
    ['san go cong nghiep', 14800, 7],
    ['san go tu nhien', 3600, 12],
  ] }))
  la('đọc được nội dung ô', k.chu.includes('san go cong nghiep'), k.chu.slice(0,150))
  la('đọc được số', k.chu.includes('14800'))
  la('giữ đủ mọi hàng', k.chu.includes('san go tu nhien') && k.chu.includes('3600'))
  la('ghi tên sheet', k.chu.includes('Thang 1') && k.tenSheet.includes('Thang 1'))
  la('ra dạng CSV, không phải dàn cột', k.chu.includes('Tu khoa,Luong tim,Thu hang'))
  la('không có sheet rỗng', k.sheetRong.length === 0)
}

// -------------------------------- NHIỀU SHEET: phải đọc hết, không bỏ sót
{
  const k = docExcel(soSach({
    'Tong quan': [['Chi so', 'Gia tri'], ['Traffic', 12000]],
    'Tu khoa': [['Tu', 'Hang'], ['sofa go', 3]],
    'Backlink': [['Trang', 'DR'], ['vidu.vn', 42]],
  }))
  la('đọc HẾT ba sheet, không chỉ sheet đầu',
     k.tenSheet.length === 3, k.tenSheet.join('|'))
  la('có dữ liệu của sheet thứ hai', k.chu.includes('sofa go'))
  la('có dữ liệu của sheet thứ ba', k.chu.includes('vidu.vn') && k.chu.includes('42'))
  la('nói trước có mấy sheet', /3 sheet có dữ liệu/.test(k.chu), k.chu.slice(0,120))
  la('mỗi sheet một khối riêng, có nhãn',
     (k.chu.match(/### SHEET:/g) || []).length === 3)
}

// ------------------------------- sheet rỗng: BỎ QUA nhưng phải NÓI RA
{
  const k = docExcel(soSach({ 'Co du lieu': [['a', 1]], 'Nhap': [], 'Trong': [[]] }))
  la('sheet rỗng không lọt vào danh sách đọc được', k.tenSheet.length === 1)
  la('nhưng VẪN kể tên sheet rỗng', k.sheetRong.length === 2, k.sheetRong.join('|'))
  la('và nói ra trong phần chữ', /Sheet rỗng/.test(k.chu), k.chu.slice(0,200))
}

// ------------------------------------------------------- sổ hoàn toàn rỗng
{
  const k = docExcel(soSach({ 'Trong': [] }))
  la('sổ rỗng thì không bịa nội dung', k.tenSheet.length === 0)
  la('và vẫn nói là sheet rỗng', /Sheet rỗng/.test(k.chu))
}

// ------------------------------------------------------------ nhận đuôi
la('nhận .xlsx', laExcel('xlsx'))
la('nhận .xls', laExcel('xls'))
la('nhận .xlsm', laExcel('xlsm'))
la('KHÔNG nhận .csv là Excel', !laExcel('csv'))
la('duoiTep đọc đúng .xlsx', duoiTep('Bản sao của Báo Cáo SEO.xlsx') === 'xlsx')

// ---------------------------- tepDinhKem KHÔNG còn từ chối Excel nữa
{
  const k = nhanDuoc('Bao Cao SEO.xlsx', 50_000)
  la('Excel được nhận, không còn bảo "lưu lại dạng .csv"', k.nhan === true,
     k.nhan ? '' : k.vi_sao)
  la('.xls cũng nhận', nhanDuoc('cu.xls', 1000).nhan === true)
  la('nhưng Word vẫn từ chối, kèm lời khuyên',
     nhanDuoc('a.docx', 1000).nhan === false)
  la('Excel quá to vẫn chặn vì kích thước',
     nhanDuoc('to.xlsx', 9_000_000).nhan === false)
}

console.log(`\nđọc Excel: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)
