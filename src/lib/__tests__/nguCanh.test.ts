/**
 * Kiểm khối ngữ cảnh gửi cho model.
 *
 * Chỗ dễ sai và sai thì nguy: cắt danh sách việc mà KHÔNG ghi là đã cắt.
 * Model đọc một danh sách cụt rồi kết luận "tháng 2 đang trống" trong khi
 * tháng 2 đầy việc — và người đọc kết luận cũng không biết là nó thiếu.
 */
import { doanDuAn, dungNguCanh, TOI_DA_VIEC, TRAN_CHU } from '../agent/nguCanh'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.log(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}

const P = [
  { ma: 'ALPHA', ten: 'Cong ty Alpha', ten_mien: 'alpha.vn' },
  { ma: 'BETA', ten: 'Du an Beta', ten_mien: null },
]

// ------------------------------------------------------------- rỗng
la('không có dự án nào thì KHÔNG gửi khối nào cả',
   dungNguCanh({ duAn: [] }) === '')

// -------------------------------------------------------- danh sách dự án
const k1 = dungNguCanh({ duAn: P })
la('liệt kê đủ mã dự án', k1.includes('ALPHA') && k1.includes('BETA'))
la('có tên miền khi dự án khai', k1.includes('alpha.vn'))
la('nói rõ đây là dữ liệu để đối chiếu, không phải câu hỏi',
   /KHÔNG phải câu hỏi/.test(k1))
la('CẤM BỊA ngay trong khối', /không bịa thêm/.test(k1))
la('chưa đoán ra dự án thì không bịa ra mục việc',
   !k1.includes('VIỆC ĐANG MỞ'))

// ------------------------------------------------------------ trọng tâm
const k2 = dungNguCanh({
  duAn: P, duAnTrongTam: { ma: 'ALPHA', ten: 'Cong ty Alpha' },
  viecDangMo: [{ ten: 'Audit technical', trang_thai: 'dang_lam',
                 bat_dau: '2027-01-05', han: '2027-01-09' }],
  kpi: [{ ten: 'Tu khoa top 10', moc: '2027-03-31', don_vi: 'tu' }],
  mucHoSo: ['ho_so_1 · da_duyet'],
})
la('có việc đang mở của dự án trọng tâm', k2.includes('Audit technical'))
la('có ngày của việc', k2.includes('2027-01-05'))
la('có KPI', k2.includes('Tu khoa top 10'))
la('có đề mục hồ sơ', k2.includes('ho_so_1'))

// Bảng rỗng phải NÓI là rỗng, không im lặng bỏ qua: im lặng thì model không
// phân biệt được "chưa có dữ liệu" với "không ai gửi dữ liệu".
const k3 = dungNguCanh({
  duAn: P, duAnTrongTam: { ma: 'BETA', ten: 'Du an Beta' },
  viecDangMo: [], kpi: [], mucHoSo: [],
})
la('dự án chưa có việc thì NÓI RA, không im lặng',
   /chưa có việc nào đang mở/.test(k3))
la('KPI rỗng cũng nói ra', /MỤC TIÊU \/ KPI[\s\S]*chưa có/.test(k3))

// ------------------------------------------------------------- cắt bớt
const nhieu = Array.from({ length: TOI_DA_VIEC + 15 }, (_, i) => ({
  ten: `Viec so ${i}`, trang_thai: 'chua_lam', bat_dau: null, han: null,
}))
const k4 = dungNguCanh({
  duAn: P, duAnTrongTam: { ma: 'ALPHA', ten: 'Cong ty Alpha' }, viecDangMo: nhieu,
})
la('quá nhiều việc thì GHI RÕ là danh sách bị cắt', /DANH SÁCH BỊ CẮT/.test(k4))
la('và nói cả tổng số thật', k4.includes(String(TOI_DA_VIEC + 15)))
la('chỉ liệt kê tới mức trần', !k4.includes(`Viec so ${TOI_DA_VIEC + 1}`))

const daiQua = Array.from({ length: 400 }, (_, i) => ({
  ma: `MA${i}`, ten: `Du an rat dai ten so ${i} ${'x'.repeat(60)}`,
}))
const k5 = dungNguCanh({ duAn: daiQua })
la('khối quá dài thì bị chặn ở trần', k5.length <= TRAN_CHU + 400)
la('và GHI RÕ là đã cắt', /ĐÃ BỊ CẮT/.test(k5))
la('cắt ở chỗ xuống dòng, không cắt giữa một dòng',
   !/[^\n]\[KHỐI NÀY/.test(k5))

// ------------------------------------------------- không gửi thứ không cần
la('KHÔNG có chỗ nào gửi nội dung hồ sơ, chỉ đề mục',
   !k2.includes('noi_dung'))

// ---------------------------------------------------------- đoán dự án
la('đoán ra dự án khi tên xuất hiện trong câu',
   doanDuAn('soan ke hoach cho Cong ty Alpha', P)?.ma === 'ALPHA')
la('đoán được bằng mã dự án', doanDuAn('ke hoach BETA quy 1', P)?.ma === 'BETA')
la('không nhắc dự án nào thì trả null', doanDuAn('soan ke hoach 3 thang', P) === null)
// Khớp mờ mà trượt thì model nhận việc của DỰ ÁN KHÁC rồi đối chiếu nhầm
// hoàn toàn — tệ hơn hẳn không gửi gì.
la('NHẮC HAI DỰ ÁN thì trả null, không chọn bừa một cái',
   doanDuAn('gop Cong ty Alpha va Du an Beta', P) === null)
la('không khớp mã quá ngắn', doanDuAn('ke hoach ab', [{ ma: 'AB', ten: 'AB' }]) === null)

console.log(`ngữ cảnh: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)
