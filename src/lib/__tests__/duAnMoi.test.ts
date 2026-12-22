/**
 * Kiểm phần thêm dự án và nối dự án với khách.
 *
 * Chỗ dễ sai và sai thì nguy: trả về một mã đã có người dùng. CSDL sẽ từ chối,
 * nhưng người dùng chỉ thấy form đỏ lên mà không hiểu vì sao, vì chính app
 * vừa gợi ý mã đó cho họ.
 */
import {
  daNoiKhach, duAnChuaCoKhach, duAnCuaKhach, goiYMa, soatDuAn, tenKhachCuaDuAn,
} from '../duAnMoi'
import type { DuAn, KhachHang } from '../database.types'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.error(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}

const da = (id: string, khach_hang_id: string | null, khach_hang: string | null = null): DuAn =>
  ({ id, ma: 'DA' + id, ten: 'Dự án ' + id, khach_hang, khach_hang_id,
     so_hop_dong: null, loai: 'day', ngay_bat_dau: null, ngay_ket_thuc: null,
     phu_trach_id: null, dang_chay: true, tao_luc: '' })
const kh = (id: string, ten: string): KhachHang =>
  ({ id, ma: 'kh' + id, ten, nganh: null, website: null, dau_moi: null,
     phu_trach_id: null, nhan: [], goi_nganh: [], kho_github: null,
     trang_thai: 'chinh_thuc', nguoi_duyet_id: null, duyet_luc: null,
     tao_luc: '', sua_luc: '' })

// --------------------------------------------------------- gợi ý mã
la('bỏ dấu và viết hoa', goiYMa('Sàn gỗ Phương Nam') === 'SANGOP', goiYMa('Sàn gỗ Phương Nam'))
la('đ thành d', goiYMa('Đất Việt') === 'DATVIE', goiYMa('Đất Việt'))
la('bỏ ký tự lạ', goiYMa('A&B Co., Ltd') === 'ABCOLT', goiYMa('A&B Co., Ltd'))
la('cắt đúng 6 ký tự', goiYMa('Công ty trách nhiệm hữu hạn').length === 6)
la('tên rỗng thì trả rỗng, không bịa', goiYMa('   ') === '')
la('tên toàn ký tự lạ thì trả rỗng', goiYMa('!!! ???') === '')
la('TRÁNH mã đã có người dùng',
   goiYMa('Askgroup', ['ASKGRO']) === 'ASKGRO2', goiYMa('Askgroup', ['ASKGRO']))
la('tránh tiếp khi số 2 cũng trùng',
   goiYMa('Askgroup', ['ASKGRO', 'ASKGRO2']) === 'ASKGRO3')
la('so mã không phân biệt hoa thường',
   goiYMa('Askgroup', ['askgro']) === 'ASKGRO2', goiYMa('Askgroup', ['askgro']))

// ------------------------------------------------------------- soát
const ok = { ma: 'ASKGRO', ten: 'SEO tổng thể', ngay_bat_dau: '', ngay_ket_thuc: '' }
la('bản hợp lệ không báo lỗi', soatDuAn(ok).length === 0)
la('thiếu mã thì báo', soatDuAn({ ...ok, ma: '' }).some((l) => l.truong === 'ma'))
la('mã có dấu cách thì báo', soatDuAn({ ...ok, ma: 'ASK GRO' }).some((l) => l.truong === 'ma'))
la('mã tiếng Việt có dấu thì báo', soatDuAn({ ...ok, ma: 'DỰÁN' }).some((l) => l.truong === 'ma'))
la('gạch ngang và gạch dưới thì cho qua',
   soatDuAn({ ...ok, ma: 'ASK-GRO_2026' }).length === 0)
la('thiếu tên thì báo', soatDuAn({ ...ok, ten: '  ' }).some((l) => l.truong === 'ten'))
la('mã TRÙNG thì báo', soatDuAn(ok, ['ASKGRO']).some((l) => l.truong === 'ma'))
la('trùng không phân biệt hoa thường', soatDuAn(ok, ['askgro']).some((l) => l.truong === 'ma'))
la('kết thúc trước bắt đầu thì báo',
   soatDuAn({ ...ok, ngay_bat_dau: '2026-03-01', ngay_ket_thuc: '2026-01-01' })
     .some((l) => l.truong === 'ngay_ket_thuc'))
la('cùng ngày thì cho qua',
   soatDuAn({ ...ok, ngay_bat_dau: '2026-03-01', ngay_ket_thuc: '2026-03-01' }).length === 0)
la('chỉ có ngày bắt đầu thì cho qua',
   soatDuAn({ ...ok, ngay_bat_dau: '2026-03-01' }).length === 0)
la('báo đủ nhiều lỗi một lúc', soatDuAn({ ma: '', ten: '', ngay_bat_dau: '2026-03-01',
   ngay_ket_thuc: '2026-01-01' }).length === 3)

// ------------------------------------------------------ nối với khách
const DS = [da('1', 'k1'), da('2', 'k1'), da('3', 'k2'), da('4', null),
            da('5', null, 'Khách cũ ghi tay')]
la('lấy đúng dự án của khách', duAnCuaKhach(DS, 'k1').map((d) => d.id).join(',') === '1,2')
la('khách không có dự án thì rỗng', duAnCuaKhach(DS, 'k9').length === 0)
la('nhặt đủ dự án chưa gắn khách',
   duAnChuaCoKhach(DS).map((d) => d.id).join(',') === '4,5',
   duAnChuaCoKhach(DS).map((d) => d.id).join(','))
la('ô chữ khách cũ KHÔNG tính là đã nối', !daNoiKhach(da('9', null, 'Askgroup')))
la('có id mới tính là đã nối', daNoiKhach(da('9', 'k1')))

const KH = [kh('k1', 'Askgroup'), kh('k2', 'Sàn gỗ')]
la('hiện tên khách theo id', tenKhachCuaDuAn(da('1', 'k1'), KH) === 'Askgroup')
la('id trỏ vào khách không thấy thì trả null, không bịa tên',
   tenKhachCuaDuAn(da('1', 'k9'), KH) === null)
la('chưa có id thì dùng ô chữ cũ',
   tenKhachCuaDuAn(da('1', null, 'Khách cũ'), KH) === 'Khách cũ')
la('ô chữ cũ toàn khoảng trắng thì coi như không có',
   tenKhachCuaDuAn(da('1', null, '   '), KH) === null)
la('không có gì cả thì null', tenKhachCuaDuAn(da('1', null), KH) === null)

console.log(`dự án mới: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)
