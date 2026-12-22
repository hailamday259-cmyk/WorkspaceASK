import { aiLamDuoc, dungLoiNhac, dungLoiNhacDayDu, layPhanDatKhi, MO_DAU } from '../loiNhac'

let dau = 0
let hong = 0
function la(ten: string, that: boolean, chiTiet = '') {
  if (that) { dau++; return }
  hong++
  console.error(`HỎNG: ${ten}${chiTiet ? ' — ' + chiTiet : ''}`)
}

// Không có bài học nào thì KHÔNG được dán gì cả.
la('rỗng → chuỗi rỗng', dungLoiNhac([]) === '')
la(
  'toàn bài rỗng → chuỗi rỗng',
  dungLoiNhac([{ noi_dung: '   ' }, { noi_dung: '' }]) === '',
)

const mot = dungLoiNhac([{ noi_dung: 'Mỗi H2 phải chứa một LSI.' }])
la('một bài: có mở đầu', mot.startsWith(MO_DAU))
la('một bài: đánh số 1', mot.includes('1. Mỗi H2 phải chứa một LSI.'))
la('một bài: không bịa thêm ví dụ', !mot.includes('Sai:') && !mot.includes('Đúng:'))

const haiCoViDu = dungLoiNhac([
  { noi_dung: 'Không mở bài sáo.', vi_du_sai: 'Trong thời đại ngày nay', vi_du_dung: 'Giày sai size hỏng cả mùa chạy.' },
  { noi_dung: 'Số liệu phải có nguồn.', vi_du_sai: '90% người chạy bị chấn thương.' },
])
la('hai bài: đánh số 1 và 2', haiCoViDu.includes('1. Không mở bài sáo.') && haiCoViDu.includes('2. Số liệu phải có nguồn.'))
la('ví dụ sai được dán', haiCoViDu.includes('Sai:  Trong thời đại ngày nay'))
la('ví dụ đúng được dán', haiCoViDu.includes('Đúng: Giày sai size hỏng cả mùa chạy.'))
la(
  'thiếu ví dụ đúng thì không dán dòng trống',
  !/Đúng: *\n/.test(haiCoViDu) && (haiCoViDu.match(/Đúng:/g) ?? []).length === 1,
)

// Bài rỗng xen giữa không được làm lệch số thứ tự.
const xen = dungLoiNhac([
  { noi_dung: 'Luật A' },
  { noi_dung: '  ' },
  { noi_dung: 'Luật B' },
])
la('bỏ bài rỗng xen giữa, số thứ tự vẫn liền', xen.includes('1. Luật A') && xen.includes('2. Luật B'), xen)
la('không còn số 3', !xen.includes('3.'))

// Khoảng trắng thừa bị cắt.
const thua = dungLoiNhac([{ noi_dung: '  Luật C  ', vi_du_sai: '  x  ' }])
la('cắt khoảng trắng thừa', thua.includes('1. Luật C') && thua.includes('Sai:  x'))

// ---- cắt mục "Đạt khi" ----

const CHUAN = `# 1.4 Audit website
Quy trình: GĐ2
Ai làm: AI làm

## Đạt khi
- Bảng đủ 26 dòng.
- Title 50-60 ký tự.

## Bẫy hay gặp
- Trang 404 trả mã 200.

## Luật cứng
- Không bịa số liệu.`

la('cắt đúng mục Đạt khi', layPhanDatKhi(CHUAN) === '- Bảng đủ 26 dòng.\n- Title 50-60 ký tự.', JSON.stringify(layPhanDatKhi(CHUAN)))
la('không lẫn mục Bẫy', !layPhanDatKhi(CHUAN).includes('404'))
la('không lẫn Luật cứng', !layPhanDatKhi(CHUAN).includes('bịa số liệu'))
la('chuẩn không có mục Đạt khi → rỗng', layPhanDatKhi('# A\n\n## Bẫy\n- x') === '')
la('chuỗi rỗng → rỗng', layPhanDatKhi('') === '')

// Mục tên gần giống không được nhận nhầm.
la('không nhận nhầm "Đạt khi nào"', layPhanDatKhi('# A\n\n## Đạt khi nào\n- x') === '')

const day = dungLoiNhacDayDu('1.4 Audit website', CHUAN, [{ noi_dung: 'Ghi "Chưa kiểm được" khi thiếu GSC.' }])
la('lời nhắc đầy đủ: có tên bước', day.includes('"1.4 Audit website"'))
la('lời nhắc đầy đủ: có tiêu chí đạt', day.includes('Title 50-60 ký tự'))
la('lời nhắc đầy đủ: có luật đã rút', day.includes('Chưa kiểm được'))
la('lời nhắc đầy đủ: không kèm Chỉ dẫn/Bẫy', !day.includes('404'))
la('không chuẩn, không luật → rỗng', dungLoiNhacDayDu('X', '# A\n\n## Bẫy\n- y', []) === '')
la(
  'có chuẩn nhưng chưa luật nào → vẫn ra tiêu chí đạt',
  dungLoiNhacDayDu('X', CHUAN, []).includes('Bảng đủ 26 dòng'),
)

// ---- bước nào AI làm được ----
la('AI làm → true', aiLamDuoc('# A\nAi làm: AI làm\n\n## Đạt khi\n- x'))
la('Người làm → false', !aiLamDuoc('# A\nAi làm: Người làm\n\n## Đạt khi\n- x'))
la('Người duyệt → false', !aiLamDuoc('# A\nAi làm: Người duyệt · người duyệt: SEO Manager'))
la('Hệ thống tự chạy → false', !aiLamDuoc('# A\nAi làm: Hệ thống tự chạy'))
la('không có dòng Ai làm → false', !aiLamDuoc('# A\n\n## Đạt khi\n- x'))
la('không nhận nhầm chữ "AI làm" ở giữa bài', aiLamDuoc('# A\nMô tả: AI làm hộ\nAi làm: Người làm') === false)
console.log(`lời nhắc: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)
