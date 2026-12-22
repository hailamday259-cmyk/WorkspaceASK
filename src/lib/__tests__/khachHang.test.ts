/**
 * Kiểm phần lọc, đếm và xuất CSV của màn Khách hàng.
 *
 * Hai chỗ dễ sai và sai thì nguy: tìm kiếm tiếng Việt phải bỏ dấu (gõ đúng dấu
 * mới ra thì ô tìm kiếm vô dụng), và ô CSV mở đầu bằng = + - @ bị Excel chạy
 * như CÔNG THỨC — mà tên khách là do người dùng gõ.
 */
import {
  locKhach, NHAN_TRANG_THAI_KHACH, nhanDangCo, oCsv, raCsv, thongKeKhach,
  tienDoLaBan,
} from '../khachHang'
import type { DuAn, HoSoDuAn, KhachHang, Nguoi, TrangThaiKhach } from '../database.types'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.error(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}

const kh = (
  id: string, ten: string, x: Partial<KhachHang> = {},
): KhachHang => ({
  id, ma: 'kh' + id, ten, ten_day_du: null, nganh: null, website: null,
  dau_moi: null, phu_trach_id: null, nhan: [], trang_thai: 'chinh_thuc',
  nguoi_them_id: null, nguoi_duyet_id: null, duyet_luc: null,
  ghi_chu_duyet: null, kho_github: null, goi_nganh: [],
  tao_luc: '', sua_luc: '', ...x,
})
const da = (id: string, khach_hang_id: string | null, dang_chay = true): DuAn =>
  ({ id, ma: 'DA' + id, ten: 'Dự án ' + id, khach_hang: null, khach_hang_id,
     so_hop_dong: null, loai: 'day', ngay_bat_dau: null, ngay_ket_thuc: null,
     phu_trach_id: null, dang_chay, tao_luc: '' })
const hs = (du_an_id: string, muc_ma: string, t: 'nhap' | 'cho_duyet' | 'da_duyet'): HoSoDuAn =>
  ({ id: du_an_id + muc_ma, du_an_id, muc_ma, noi_dung: null, tep_github: null,
     trang_thai: t, nguoi_sua_id: null, nguoi_duyet_id: null, duyet_luc: null,
     tao_luc: '', sua_luc: '' })

const DS = [
  kh('1', 'Công ty Hồng Sâm', { nganh: 'Hồng sâm', nhan: ['Duy trì'] }),
  kh('2', 'Sàn gỗ Phương Nam', { nganh: 'Sàn gỗ', nhan: ['Dự án đẩy', 'Chỉ Ads'] }),
  kh('3', 'Khách mới chờ duyệt', { trang_thai: 'cho_duyet', nhan: ['Duy trì'] }),
]

// ------------------------------------------------------------ lọc
la('không lọc gì thì giữ nguyên', locKhach(DS).length === 3)
la('tìm theo tên', locKhach(DS, { tim: 'sàn gỗ' }).length === 1)
la('tìm BỎ DẤU vẫn ra', locKhach(DS, { tim: 'san go' }).length === 1,
   String(locKhach(DS, { tim: 'san go' }).length))
la('tìm bỏ dấu chữ đ', locKhach(DS, { tim: 'du an day' }).length === 0)
la('tìm không phân biệt hoa thường', locKhach(DS, { tim: 'HỒNG SÂM' }).length === 1)
la('tìm theo mã khách', locKhach(DS, { tim: 'kh2' }).length === 1)
la('tìm theo ngành', locKhach(DS, { tim: 'hong sam' }).length === 1)
la('khoảng trắng thừa không làm hỏng tìm kiếm',
   locKhach(DS, { tim: '   san go  ' }).length === 1)
la('tìm không thấy thì ra rỗng', locKhach(DS, { tim: 'xyzkhongco' }).length === 0)

la('lọc theo dịch vụ', locKhach(DS, { dichVu: 'Duy trì' }).length === 2)
la('dịch vụ rỗng = mọi dịch vụ', locKhach(DS, { dichVu: '' }).length === 3)
la('lọc theo tình trạng',
   locKhach(DS, { trangThai: 'cho_duyet' }).length === 1)
la('lọc chồng nhau cùng lúc',
   locKhach(DS, { dichVu: 'Duy trì', trangThai: 'chinh_thuc' }).length === 1)
la('lọc chồng nhau không khớp ai thì rỗng',
   locKhach(DS, { dichVu: 'Chỉ Ads', trangThai: 'cho_duyet' }).length === 0)

// ------------------------------------------------------------ đếm
const DU_AN = [da('d1', '1'), da('d2', '2', false), da('d3', null)]
const tk = thongKeKhach(DS, DU_AN)
la('tất cả khách', tk.tatCa === 3, String(tk.tatCa))
la('hợp đồng đếm khách chính thức', tk.hopDong === 2, String(tk.hopDong))
la('đang thực thi KHÁC hợp đồng: chỉ khách có dự án ĐANG CHẠY',
   tk.dangThucThi === 1, String(tk.dangThucThi))
la('chờ duyệt', tk.choDuyet === 1, String(tk.choDuyet))
la('dự án không gắn khách nào thì không đếm nhầm cho ai',
   thongKeKhach([kh('9', 'X')], [da('dx', null)]).dangThucThi === 0)
la('danh sách rỗng không vỡ', thongKeKhach([], []).tatCa === 0)

// ------------------------------------------------------- nhãn đang có
// Thứ tự tiếng Việt: u đứng trước ư/ự, nên "Duy trì" trước "Dự án đẩy".
// Kỳ vọng đầu tiên của bộ kiểm này sai, không phải hàm sai.
la('gom đúng nhãn có thật, xếp theo thứ tự tiếng Việt',
   nhanDangCo(DS).join(',') === 'Chỉ Ads,Duy trì,Dự án đẩy',
   nhanDangCo(DS).join(','))
la('không có khách thì không dựng nút lọc nào', nhanDangCo([]).length === 0)

// ------------------------------------------------------- tiến độ La bàn
la('khách CHƯA CÓ DỰ ÁN trả null, không phải 0/11',
   tienDoLaBan('3', DU_AN, [], 11) === null)
const t1 = tienDoLaBan('1', DU_AN, [hs('d1', 'C-DA-01', 'da_duyet'),
                                   hs('d1', 'C-DA-02', 'nhap')], 11)
la('đếm đúng số mục đã duyệt', t1?.daDuyet === 1, JSON.stringify(t1))
la('tổng nhân theo số dự án của khách', t1?.tong === 11, JSON.stringify(t1))
const t2 = tienDoLaBan('1', [da('d1', '1'), da('d4', '1')],
                       [hs('d1', 'C-DA-01', 'da_duyet'), hs('d4', 'C-DA-01', 'da_duyet')], 11)
la('khách hai dự án thì cộng cả hai',
   t2?.daDuyet === 2 && t2?.tong === 22, JSON.stringify(t2))
la('không tính hồ sơ của dự án khách khác',
   tienDoLaBan('1', DU_AN, [hs('d2', 'C-DA-01', 'da_duyet')], 11)?.daDuyet === 0)

// --------------------------------------------- CSV: chặn công thức
la('ô mở đầu bằng = bị vô hiệu hoá', oCsv('=cmd|calc').startsWith('"\'='),
   oCsv('=cmd|calc'))
la('ô mở đầu bằng + bị vô hiệu hoá', oCsv('+1+1').startsWith('"\'+'))
la('ô mở đầu bằng - bị vô hiệu hoá', oCsv('-2+3').startsWith('"\'-'))
la('ô mở đầu bằng @ bị vô hiệu hoá', oCsv('@SUM(A1)').startsWith('"\'@'))
la('chữ bình thường KHÔNG bị thêm nháy', oCsv('Công ty Hồng Sâm') === '"Công ty Hồng Sâm"')
la('dấu nháy kép trong ô được nhân đôi', oCsv('Công ty "ABC"') === '"Công ty ""ABC"""')
la('null thành ô rỗng', oCsv(null) === '""')
la('số vẫn ra số, không bị thêm nháy', oCsv(5) === '"5"')

const NG: Nguoi[] = [{ id: 'n1', ho_ten: 'Người A' } as Nguoi]
const csv = raCsv([kh('1', 'Hồng Sâm', { nhan: ['Duy trì'], phu_trach_id: 'n1' })], NG)
la('CSV mở đầu bằng BOM để Excel đọc đúng tiếng Việt', csv.startsWith('\ufeff'))
la('CSV có dòng đầu đề', csv.includes('"Mã khách"'))
la('CSV điền tên người phụ trách, không phải id', csv.includes('"Người A"'))
la('CSV dịch tình trạng sang tiếng Việt', csv.includes('"Chính thức"'))
la('CSV xuống dòng kiểu CRLF', csv.includes('\r\n'))
la('CSV rỗng vẫn có dòng đầu đề', raCsv([]).split('\r\n').length === 1)

la('đủ nhãn tiếng Việt cho ba tình trạng',
   (['cho_duyet', 'chinh_thuc', 'tu_choi'] as TrangThaiKhach[])
     .every((t) => (NHAN_TRANG_THAI_KHACH[t] ?? '').length > 0))

console.log(`khách hàng: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)
