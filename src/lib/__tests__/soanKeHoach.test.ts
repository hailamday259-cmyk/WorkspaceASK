/**
 * Ý định thứ 5 — soan_ke_hoach — và bộ dò việc trùng.
 *
 * Phép quan trọng nhất: kế hoạch KHÔNG có dự án thì phải hỏi lại, và việc
 * trùng thì CẢNH BÁO chứ không tự bỏ.
 */
import { kiemYDinh, LUOC_DO_YDINH, LOI_HE_THONG } from '../agent/yDinh'
import { rutGon, timTrung } from '../agent/trungViec'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.log(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}

// --------------------------------------------------------------- lược đồ
const E = (LUOC_DO_YDINH.properties.y_dinh.items.properties.loai
  .enum as readonly string[])
la('lược đồ có soan_ke_hoach', E.includes('soan_ke_hoach'))
la('vẫn giữ đủ 4 loại cũ',
   ['tao_viec', 'giao_ai', 'xep_lai_lich', 'bao_nghi'].every((x) => E.includes(x)))
la('có trường giai_doan',
   'giai_doan' in LUOC_DO_YDINH.properties.y_dinh.items.properties)
la('giai_doan nằm trong required',
   (LUOC_DO_YDINH.properties.y_dinh.items.required as readonly string[])
     .includes('giai_doan'))

// ------------------------------------------------------------ lời dặn model
la('dạy model nhận câu soạn kế hoạch', /soan_ke_hoach/.test(LOI_HE_THONG))
la('nói rõ KHÔNG phải khong_hieu', /KHÔNG phải khong_hieu/.test(LOI_HE_THONG))
la('bắt buộc có dự án', /BẮT BUỘC có du_an/.test(LOI_HE_THONG))
// Đây là chỗ dễ hỏng nhất: model thấy tệp thiếu tháng 3 thì rất muốn nghĩ
// thêm việc cho đủ ba tháng. Nghĩ thêm là bịa.
la('cấm nghĩ thêm việc cho đủ giai đoạn', /đừng tự nghĩ thêm việc/.test(LOI_HE_THONG))

// ------------------------------------------------------------- kiemYDinh
const mot = (o: Record<string, unknown>) => kiemYDinh([o])[0]

const k = mot({ loai: 'soan_ke_hoach', ten: 'Audit technical', du_an: 'Dự án A',
                giai_doan: 'Giai đoạn 2', han: '2027-02-10', so_luong: 1 })
la('nhận ý định soạn kế hoạch', k?.loai === 'soan_ke_hoach')
la('giữ nhãn giai đoạn',
   k?.loai === 'soan_ke_hoach' && k.giai_doan === 'Giai đoạn 2')
la('giữ dự án', k?.loai === 'soan_ke_hoach' && k.du_an === 'Dự án A')
la('giữ hạn', k?.loai === 'soan_ke_hoach' && k.han === '2027-02-10')

la('thiếu tên việc thì về khong_hieu',
   mot({ loai: 'soan_ke_hoach', du_an: 'A' })?.loai === 'khong_hieu')
la('và lý do nói rõ là trong kế hoạch',
   /kế hoạch/.test((mot({ loai: 'soan_ke_hoach', du_an: 'A' }) as
     { ly_do: string }).ly_do))

// Dùng chung khối làm sạch với tao_viec, nên các trần cũ phải còn nguyên.
la('vẫn chặn trần số lượng 50',
   (mot({ loai: 'soan_ke_hoach', ten: 'X', du_an: 'A', so_luong: 900 }) as
     { so_luong: number }).so_luong === 50)
la('vẫn bỏ giờ âm',
   (mot({ loai: 'soan_ke_hoach', ten: 'X', du_an: 'A', gio_uoc: -4 }) as
     { gio_uoc: number | null }).gio_uoc === null)
// Model hay trả một đầu khoảng mà quên đầu kia; đoán nốt là bịa ngày.
la('thiếu một đầu khoảng thì bỏ cả khoảng',
   (mot({ loai: 'soan_ke_hoach', ten: 'X', du_an: 'A', tu_ngay: '2027-01-01' }) as
     { tu_ngay: string | null }).tu_ngay === null)
la('giai_doan rỗng thì về null',
   (mot({ loai: 'soan_ke_hoach', ten: 'X', du_an: 'A', giai_doan: '   ' }) as
     { giai_doan: string | null }).giai_doan === null)
la('tao_viec KHÔNG mọc ra giai_doan',
   !('giai_doan' in (mot({ loai: 'tao_viec', ten: 'X' }) as object)))

// --------------------------------------------------------------- dò trùng
la('rút gọn bỏ dấu và hoa thường',
   rutGon('Audit Technical') === rutGon('audit technical'))
la('rút gọn bỏ đuôi đánh số app tự thêm',
   rutGon('Viết bài (2/5)') === rutGon('Viết bài'))
la('rút gọn bỏ dấu tiếng Việt',
   rutGon('Viết bài chuẩn SEO') === 'viet bai chuan seo')

const DA_CO = [
  { ten: 'Audit technical', trang_thai: 'dang_lam', han: '2027-01-09' },
  { ten: 'Viết bài (1/5)', trang_thai: 'chua_lam', han: null },
]
la('tìm ra việc trùng', timTrung('AUDIT TECHNICAL', DA_CO)?.ten === 'Audit technical')
la('trả kèm trạng thái và hạn để người duyệt nhìn được',
   timTrung('audit technical', DA_CO)?.han === '2027-01-09')
la('trùng cả khi đuôi đánh số khác nhau',
   timTrung('Viết bài (3/5)', DA_CO)?.ten === 'Viết bài (1/5)')
la('không trùng thì trả null', timTrung('Nghiên cứu từ khoá', DA_CO) === null)
la('tên rỗng không trùng bừa', timTrung('   ', DA_CO) === null)
// Khớp mờ mà trượt thì người duyệt thấy cảnh báo sai; vài lần là họ bỏ qua
// mọi cảnh báo, lúc ấy cái cờ này thành vô dụng.
la('KHÔNG khớp mờ: tên gần giống không tính là trùng',
   timTrung('Audit technical tháng 2', DA_CO) === null)
la('danh sách rỗng thì trả null', timTrung('Audit technical', []) === null)

console.log(`soạn kế hoạch: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)
