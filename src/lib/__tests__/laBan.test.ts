/**
 * Kiểm phần ghép La bàn dự án.
 *
 * Hai chỗ dễ sai và sai thì nguy: mục chưa ai điền phải vẫn hiện ra (không thì
 * không ai biết cần điền gì), và thẻ tóm tắt chỉ được hiện bản ĐÃ DUYỆT (hiện
 * nháp lên là người đọc tưởng đã chốt rồi đi làm theo).
 */
import { coNhap, demLaBan, gopLaBan, NHAN_TRANG_THAI_HO_SO, noiDungDaDuyet } from '../laBan'
import type { HoSoDuAn, MucHoSo, TrangThaiHoSo } from '../database.types'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.error(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}

const m = (ma: string, thu_tu: number, x: Partial<MucHoSo> = {}): MucHoSo => ({
  ma, ten: 'Mục ' + ma, dang_nhap: 'Chữ', tep_mau: null,
  o_cu_gop_vao: null, thu_tu, dang_dung: true, ...x,
})
const h = (muc_ma: string, trang_thai: TrangThaiHoSo, noi_dung: string | null = null): HoSoDuAn => ({
  id: 'h-' + muc_ma, du_an_id: 'da1', muc_ma, noi_dung, tep_github: null,
  trang_thai, nguoi_sua_id: null, nguoi_duyet_id: null, duyet_luc: null,
  tao_luc: '', sua_luc: '',
})

const DANH_MUC = [m('C-DA-03', 3), m('C-DA-01', 1), m('C-DA-16', 16)]

// ------------------------------------------------------------ ghép
const trong = gopLaBan(DANH_MUC, [])
la('dự án chưa điền gì vẫn hiện đủ mục', trong.length === 3, String(trong.length))
la('mục chưa điền thì coi là nháp', trong.every((d) => d.trang_thai === 'nhap'))
la('mục chưa điền thì ban là null', trong.every((d) => d.ban === null))
la('sắp theo thứ tự, không theo thứ tự truyền vào',
   trong.map((d) => d.muc.ma).join(',') === 'C-DA-01,C-DA-03,C-DA-16',
   trong.map((d) => d.muc.ma).join(','))

const co = gopLaBan(DANH_MUC, [h('C-DA-03', 'da_duyet', 'Nội dung chốt')])
la('mục đã điền lấy đúng trạng thái',
   co.find((d) => d.muc.ma === 'C-DA-03')!.trang_thai === 'da_duyet')
la('mục khác không bị lây trạng thái',
   co.filter((d) => d.trang_thai === 'nhap').length === 2)

// Bản của mục không còn trong danh mục thì bỏ qua, không dựng dòng ma.
const thua = gopLaBan(DANH_MUC, [h('C-DA-99', 'da_duyet', 'Mục đã gỡ')])
la('bản của mục đã gỡ khỏi danh mục thì không hiện', thua.length === 3)

// ------------------------------------------------------------ đếm
const d0 = demLaBan(trong)
la('chưa điền gì: tất cả là nháp',
   d0.tong === 3 && d0.nhap === 3 && d0.daDuyet === 0 && d0.choDuyet === 0,
   JSON.stringify(d0))
const d1 = demLaBan(gopLaBan(DANH_MUC, [
  h('C-DA-01', 'da_duyet'), h('C-DA-03', 'cho_duyet'),
]))
la('đếm đúng ba trạng thái',
   d1.daDuyet === 1 && d1.choDuyet === 1 && d1.nhap === 1 && d1.tong === 3,
   JSON.stringify(d1))
la('ba số cộng lại bằng tổng', d1.daDuyet + d1.choDuyet + d1.nhap === d1.tong)

// ------------------------------------------------- chỉ hiện bản đã duyệt
const duyet = gopLaBan(DANH_MUC, [h('C-DA-01', 'da_duyet', 'Đã chốt')])[0]
la('thẻ hiện nội dung bản đã duyệt', noiDungDaDuyet(duyet) === 'Đã chốt')
la('bản đã duyệt không gắn nhãn có nháp', coNhap(duyet) === false)

const nhap = gopLaBan(DANH_MUC, [h('C-DA-01', 'nhap', 'Mới gõ dở')])[0]
la('KHÔNG hé nội dung nháp ra thẻ', noiDungDaDuyet(nhap) === null)
la('nhưng có báo là đang có nháp', coNhap(nhap) === true)

const cho = gopLaBan(DANH_MUC, [h('C-DA-01', 'cho_duyet', 'Chờ sếp xem')])[0]
la('chờ duyệt cũng KHÔNG hé nội dung', noiDungDaDuyet(cho) === null)
la('chờ duyệt vẫn tính là có nháp', coNhap(cho) === true)

const rong = gopLaBan(DANH_MUC, [h('C-DA-01', 'nhap', '   ')])[0]
la('nháp chỉ có dấu cách thì không tính là có nháp', coNhap(rong) === false)
la('mục chưa mở ra thì không tính là có nháp', coNhap(trong[0]) === false)

// ------------------------------------------------------------- nhãn
la('đủ nhãn tiếng Việt cho ba trạng thái',
   (['nhap', 'cho_duyet', 'da_duyet'] as TrangThaiHoSo[])
     .every((t) => (NHAN_TRANG_THAI_HO_SO[t] ?? '').length > 0))

console.log(`la bàn: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)
