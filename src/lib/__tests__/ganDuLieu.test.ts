import {
  chuanThanhThe, demViec, duAnChamTienDo, duAnThanhBangKpi, duAnThanhDong,
  kpiThanhDong, kpiThanhThe, nguoiTrongViec, nhomTheoMucDat, soNgay,
  phongTheoNhom, soNgayTrongThang, trungViMucDat, viecThanhTask,
} from '../ganDuLieu'
import type { BaiHoc, ChuanSkill, DinhMucViec, DuAn, Kpi, KpiThucTe, Nguoi, Viec } from '../database.types'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.error(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}
const bang = (ten: string, a: unknown, b: unknown) =>
  la(ten, JSON.stringify(a) === JSON.stringify(b), `được ${JSON.stringify(a)}, cần ${JSON.stringify(b)}`)

const v = (x: Partial<Viec>): Viec => ({
  id: 'v1', ma: 'V-1', ten: 'Việc', mo_ta: null, du_an_id: 'd1', dinh_muc_id: null,
  nguoi_lam_id: null, nguoi_tao_id: null, viec_cha_id: null, trang_thai: 'chua_lam',
  uu_tien: 3, gio_uoc: 2, bat_dau: null, han: null, xong_luc: null, chuan_ma: null,
  tu_agent: false, tao_luc: '', sua_luc: '', ...x,
})
const n = (id: string, ten: string): Nguoi => ({
  id, email: id + '@ask.vn', ho_ten: ten, vai_tro: 'nhan_vien',
  quy_gio_ngay: 6, dang_lam_viec: true, tao_luc: '',
})

/* ---- số ngày trong tháng ---- */
bang('tháng 12 có 31 ngày', soNgayTrongThang(2026, 12), 31)
bang('tháng 2/2026 có 28 ngày', soNgayTrongThang(2026, 2), 28)
bang('tháng 2/2028 nhuận có 29 ngày', soNgayTrongThang(2028, 2), 29)
bang('tháng 4 có 30 ngày', soNgayTrongThang(2026, 4), 30)

/* ---- việc thành thanh trên dòng thời gian ---- */
const dm: DinhMucViec[] = [{ id: 'm1', ten: 'Content', gio_chuan: 4, mo_ta: null, tao_luc: '' } as DinhMucViec]
const ng = [n('n1', 'Chị A'), n('n2', 'Anh B')]

let t = viecThanhTask([v({ bat_dau: '2026-12-05', han: '2026-12-09', nguoi_lam_id: 'n1', dinh_muc_id: 'm1' })], ng, dm, 2026, 12)
bang('ngày bắt đầu và hạn trong tháng', [t[0].start, t[0].end], [5, 9])
bang('lấy tên người làm', t[0].owner, 'Chị A')
bang('lấy tên nhóm từ định mức', t[0].group, 'Content')

t = viecThanhTask([v({ nguoi_lam_id: null, dinh_muc_id: null })], ng, dm, 2026, 12)
bang('chưa giao thì ghi Chưa giao', t[0].owner, 'Chưa giao')
bang('chưa có định mức thì ghi Chưa phân nhóm', t[0].group, 'Chưa phân nhóm')
bang('không có ngày nào thì vẽ đúng 1 ô', [t[0].start, t[0].end], [1, 1])

t = viecThanhTask([v({ han: '2026-12-20' })], ng, dm, 2026, 12)
bang('chỉ có hạn thì start = end = hạn', [t[0].start, t[0].end], [20, 20])

t = viecThanhTask([v({ bat_dau: '2026-11-28', han: '2027-01-04' })], ng, dm, 2026, 12)
bang('việc vắt qua tháng bị kẹp vào mép', [t[0].start, t[0].end], [1, 31])

t = viecThanhTask([v({ bat_dau: '2026-12-09', han: '2026-12-05' })], ng, dm, 2026, 12)
la('hạn trước ngày bắt đầu thì end không nhỏ hơn start', t[0].end >= t[0].start)

t = viecThanhTask([v({ ma: null as unknown as string, id: 'abcdef1234' })], ng, dm, 2026, 12)
la('không có mã thì lấy đầu id', t[0].code.length > 0)

t = viecThanhTask(
  [v({ id: 'a', viec_cha_id: null }), v({ id: 'b', viec_cha_id: 'a' })], ng, dm, 2026, 12)
bang('việc con được đánh dấu sub', [t[0].sub, t[1].sub], [undefined, true])

bang('danh sách người lọc có Mọi người đứng đầu',
  nguoiTrongViec([{ owner: 'Z' }, { owner: 'A' }, { owner: 'A' }] as never),
  ['Mọi người', 'A', 'Z'])

/* ---- đếm việc, và "trễ" ---- */
const d = demViec([
  v({ id: '1', trang_thai: 'xong', han: '2026-12-01' }),
  v({ id: '2', trang_thai: 'chua_lam', han: '2026-12-01' }),
  v({ id: '3', trang_thai: 'dang_lam', han: '2026-12-31' }),
  v({ id: '4', trang_thai: 'huy', han: '2026-12-01' }),
  v({ id: '5', trang_thai: 'cho_nguoi', han: null }),
  v({ id: '6', trang_thai: 'ai_dang_chay', han: '2026-12-01' }),
], '2026-12-15')
bang('tổng', d.tong, 6)
bang('xong', d.xong, 1)
la('việc xong không tính là trễ', d.tre === 2, `trễ = ${d.tre}`)
la('việc huỷ không tính là trễ', d.tre === 2)
la('việc không có hạn không tính là trễ', d.tre === 2)

/* ---- KPI ---- */
const kpi: Kpi[] = [
  { id: 'k1', du_an_id: 'd1', ten: 'Top 1-5', moc: '16/06', muc_tieu_thang: null, muc_tieu_cuoi: 80, don_vi: '%', tao_luc: '' },
  { id: 'k2', du_an_id: 'd1', ten: 'Chưa nhập', moc: null, muc_tieu_thang: null, muc_tieu_cuoi: 50, don_vi: '%', tao_luc: '' },
]
const tt: KpiThucTe[] = [
  { id: 'a', kpi_id: 'k1', ky: '2026-10-01', gia_tri: 30, nhap_boi_id: null, nhap_luc: '' },
  { id: 'b', kpi_id: 'k1', ky: '2026-12-01', gia_tri: 62, nhap_boi_id: null, nhap_luc: '' },
  { id: 'c', kpi_id: 'k1', ky: '2026-11-01', gia_tri: 45, nhap_boi_id: null, nhap_luc: '' },
]
const the = kpiThanhThe(kpi, tt)
bang('lấy kỳ MỚI NHẤT chứ không phải dòng cuối', the[0].actual, 62)
bang('KPI chưa nhập số thì actual 0 và có cờ', [the[1].actual, the[1].chuaCoSo], [0, true])
la('KPI đã nhập thì không gắn cờ chưa có số', the[0].chuaCoSo === false)

const duAn: DuAn[] = [{ id: 'd1', ma: 'DA1', ten: 'Dự án 1', khach_hang: null, so_hop_dong: null,
  loai: 'duy_tri', ngay_bat_dau: null, ngay_ket_thuc: null, phu_trach_id: 'n2', dang_chay: true, tao_luc: '' }]
const dong = kpiThanhDong(kpi, tt, duAn, ng)
bang('tiến độ = thực tế / mục tiêu', dong[0].progress, Math.round((62 / 80) * 100))
bang('chưa có hợp đồng thì ghi chưa nhập', dong[0].contract, '— chưa nhập —')
bang('lấy người phụ trách dự án', dong[0].pic, 'Anh B')
bang('KPI chưa nhập số thì cảnh báo nói đúng vậy', dong[1].warn, 'Chưa nhập số')
la('mục tiêu bằng 0 thì không chia cho 0',
  kpiThanhDong([{ ...kpi[0], muc_tieu_cuoi: null }], [], duAn, ng)[0].progress === 0)

/* ---- dự án ---- */
const dd = duAnThanhDong(duAn, [
  v({ id: '1', du_an_id: 'd1', trang_thai: 'xong' }),
  v({ id: '2', du_an_id: 'd1', trang_thai: 'chua_lam' }),
  v({ id: '3', du_an_id: 'khac', trang_thai: 'xong' }),
], ng, '2026-12-15')
bang('chỉ đếm việc của đúng dự án', [dd[0].tong, dd[0].xong], [2, 1])
bang('phần trăm xong', dd[0].pct, 50)
bang('dự án không có việc nào thì 0%, không chia cho 0',
  duAnThanhDong(duAn, [], ng, '2026-12-15')[0].pct, 0)

/* ---- kho skill ---- */
const cs: ChuanSkill[] = [
  { id: 'c1', ma: 'a', ten: 'Bước A', noi_dung: '', phien_ban: 2, dang_dung: true, tao_luc: '', sua_luc: '' },
  { id: 'c2', ma: 'b', ten: 'Bước B', noi_dung: '', phien_ban: 1, dang_dung: true, tao_luc: '', sua_luc: '' },
]
const bh = [
  { chuan_ma: 'a', trang_thai: 'dang_dung' }, { chuan_ma: 'a', trang_thai: 'dang_dung' },
  { chuan_ma: 'a', trang_thai: 'cho_duyet' }, { chuan_ma: 'a', trang_thai: 'bo' },
  { chuan_ma: null, trang_thai: 'dang_dung' },
] as BaiHoc[]
const ts = chuanThanhThe(cs, bh)
bang('chỉ đếm luật ĐANG DÙNG', ts[0].soLuat, 2)
bang('bước chưa có luật nào thì 0', ts[1].soLuat, 0)
la('bài học không gắn bước nào thì bỏ qua, không nổ', ts.length === 2)

/* ---- bảng quản trị mục tiêu ---- */
bang('số ngày giữa hai mốc', soNgay('2026-12-01', '2026-12-31'), 30)
la('ngày đích trước ngày gốc thì âm', soNgay('2026-12-31', '2026-12-01') === -30)

const d2: DuAn = { id: 'd2', ma: 'DA2', ten: 'Dự án 2', khach_hang: null, so_hop_dong: 'HD-9',
  loai: 'day', ngay_bat_dau: '2026-01-01', ngay_ket_thuc: '2026-12-31', phu_trach_id: 'n1',
  dang_chay: true, tao_luc: '' }
const k2: Kpi[] = [
  { id: 'x1', du_an_id: 'd2', ten: 'A', moc: 'GĐ2', muc_tieu_thang: 10, muc_tieu_cuoi: 100, don_vi: '%', tao_luc: '' },
  { id: 'x2', du_an_id: 'd2', ten: 'B', moc: null, muc_tieu_thang: 20, muc_tieu_cuoi: 200, don_vi: '%', tao_luc: '' },
  { id: 'x3', du_an_id: 'd2', ten: 'Chưa có số', moc: null, muc_tieu_thang: 50, muc_tieu_cuoi: 500, don_vi: '%', tao_luc: '' },
]
const t2: KpiThucTe[] = [
  { id: 'p', kpi_id: 'x1', ky: '2026-12-01', gia_tri: 15, nhap_boi_id: null, nhap_luc: '' },
  { id: 'q', kpi_id: 'x2', ky: '2026-12-01', gia_tri: 10, nhap_boi_id: null, nhap_luc: '' },
]
const bk = duAnThanhBangKpi([d2], k2, t2, ng, '2026-07-02')
bang('trung bình % tháng của các KPI CÓ số', bk[0].month, Math.round((150 + 50) / 2))
bang('KPI chưa nhập số không kéo trung bình xuống', bk[0].month, 100)
bang('% thời gian hợp đồng đã trôi', bk[0].elapsed, Math.round((182 / 364) * 100))
la('còn hạn thì không đánh dấu trễ', bk[0].late === false)
la('còn hạn thì ghi còn bao nhiêu ngày', bk[0].due.startsWith('còn '))
bang('lấy mốc từ KPI có mốc', bk[0].phase, 'GĐ2')

const bkTre = duAnThanhBangKpi([d2], k2, t2, ng, '2027-02-01')
la('quá hạn thì đánh dấu trễ', bkTre[0].late === true)
la('quá hạn thì ghi quá bao nhiêu ngày', bkTre[0].due.startsWith('quá '))
bang('% thời gian không vượt quá 100', bkTre[0].elapsed, 100)

const bkTrong = duAnThanhBangKpi([{ ...d2, ngay_bat_dau: null, ngay_ket_thuc: null }], k2, [], ng, '2026-07-02')
bang('chưa có số thực tế thì month là null, KHÔNG phải 0', bkTrong[0].month, null)
bang('chưa khai ngày thì elapsed null', bkTrong[0].elapsed, null)
bang('chưa khai ngày thì không ghi hạn', bkTrong[0].due, '')

bang('nhóm theo mức đạt',
  nhomTheoMucDat([{ month: 150 }, { month: 105 }, { month: 90 }, { month: 10 }, { month: null }] as never),
  { vuot: 1, dung: 1, gan: 1, chua: 1, chuaCoSo: 1 })

bang('trung vị lẻ', trungViMucDat([{ month: 10 }, { month: 50 }, { month: 30 }] as never), 30)
bang('trung vị chẵn', trungViMucDat([{ month: 10 }, { month: 50 }] as never), 30)
bang('trung vị bỏ qua dự án chưa có số',
  trungViMucDat([{ month: null }, { month: 40 }] as never), 40)
bang('chưa dự án nào có số thì trung vị null',
  trungViMucDat([{ month: null }] as never), null)

bang('dự án chậm: thời gian vượt KPI cuối quá 10 điểm',
  duAnChamTienDo([{ final: 48, elapsed: 92 }, { final: 95, elapsed: 100 },
                  { final: null, elapsed: 90 }, { final: 90, elapsed: null }] as never).length, 1)

/* ---- phòng làm việc ---- */
const ph = phongTheoNhom([
  v({ id: '1', du_an_id: 'd1', dinh_muc_id: 'm1', trang_thai: 'chua_lam' }),
  v({ id: '2', du_an_id: 'd1', dinh_muc_id: 'm1', trang_thai: 'cho_nguoi' }),
  v({ id: '3', du_an_id: 'd1', dinh_muc_id: 'm1', trang_thai: 'xong' }),
  v({ id: '4', du_an_id: 'd1', dinh_muc_id: 'm1', trang_thai: 'huy' }),
  v({ id: '5', du_an_id: 'd1', dinh_muc_id: null, trang_thai: 'ai_dang_chay' }),
], duAn, dm)
bang('gộp theo nhóm và dự án', ph.length, 2)
bang('việc mở không tính việc xong và việc huỷ', ph[0].open, 2)
bang('đếm chờ người', ph[0].waiting, 1)
bang('nhóm trống thì ghi Chưa phân nhóm', ph[1].name, 'Chưa phân nhóm')
bang('đếm AI đang chạy', ph[1].running, 1)

console.log(`gán dữ liệu: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)
