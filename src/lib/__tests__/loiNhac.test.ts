import { dungLoiNhac, MO_DAU } from '../loiNhac'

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

console.log(`\nlời nhắc: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)
