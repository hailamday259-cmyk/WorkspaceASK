/**
 * Kiểm thử bộ xếp lịch. Chạy:
 *   npm run test:scheduler
 *
 * Không dùng framework để khỏi thêm dependency — chỉ cần node.
 */

import { xepLich, type NguoiLich, type ThamSoXep, type ViecCanXep } from '../scheduler'
import { themNgay } from '../ngay'

let pass = 0
let fail = 0
const loi: string[] = []

function test(ten: string, fn: () => void) {
  try {
    fn()
    pass++
    console.log(`  PASS  ${ten}`)
  } catch (e) {
    fail++
    const m = e instanceof Error ? e.message : String(e)
    loi.push(`${ten}: ${m}`)
    console.log(`  FAIL  ${ten}\n        ${m}`)
  }
}
function bang<T>(thuc: T, mong: T, ghiChu = '') {
  const a = JSON.stringify(thuc)
  const b = JSON.stringify(mong)
  if (a !== b) throw new Error(`${ghiChu} — nhận ${a}, mong đợi ${b}`)
}
function dung(dieuKien: boolean, ghiChu: string) {
  if (!dieuKien) throw new Error(ghiChu)
}

/* ------------------------------------------------------- dữ liệu nền */

// 2026-12-21 là thứ Hai.
const T2 = '2026-12-21'
const NGUOI: NguoiLich[] = [
  { id: 'an', ho_ten: 'An', quy_gio_ngay: 6 },
  { id: 'binh', ho_ten: 'Bình', quy_gio_ngay: 6 },
]
const nen = (them: Partial<ThamSoXep> = {}): ThamSoXep => ({
  batDau: T2,
  nguoi: NGUOI,
  ...them,
})
const v = (
  khoa: string,
  gio: number,
  them: Partial<ViecCanXep> = {},
): ViecCanXep => ({
  khoa,
  ten: khoa,
  gio_uoc: gio,
  nguoi_lam_id: 'an',
  uu_tien: 3,
  ...them,
})

console.log('\n=== 1. Quỹ giờ là ràng buộc cứng ===')

test('một việc 4 giờ nằm gọn trong ngày đầu', () => {
  const r = xepLich([v('a', 4)], nen())
  bang(r.viec[0].lat, [{ ngay: T2, gio: 4 }])
  bang(r.viec[0].han, T2)
})

test('việc 15 giờ bị cắt thành 6+6+3, KHÔNG nhét quá 6 giờ/ngày', () => {
  const r = xepLich([v('a', 15)], nen())
  bang(r.viec[0].lat.map((l) => l.gio), [6, 6, 3])
  bang(r.viec[0].bat_dau, T2)
  bang(r.viec[0].han, themNgay(T2, 2))
})

test('ba việc 4 giờ của cùng một người không dồn vào một ngày', () => {
  const r = xepLich([v('a', 4), v('b', 4), v('c', 4)], nen())
  const theoNgay = new Map<string, number>()
  for (const x of r.viec) for (const l of x.lat)
    theoNgay.set(l.ngay, (theoNgay.get(l.ngay) ?? 0) + l.gio)
  for (const [ngay, gio] of theoNgay)
    dung(gio <= 6.0001, `ngày ${ngay} bị nhét ${gio} giờ, quá quỹ 6`)
})

test('tổng giờ xếp ra luôn bằng tổng giờ yêu cầu', () => {
  const ds = [v('a', 7), v('b', 3.5), v('c', 11)]
  const r = xepLich(ds, nen())
  const tong = r.viec.reduce((s, x) => s + x.lat.reduce((t, l) => t + l.gio, 0), 0)
  bang(Math.round(tong * 100) / 100, 21.5)
})

console.log('\n=== 2. Ngày nghỉ ===')

test('không xếp vào thứ bảy chủ nhật', () => {
  const r = xepLich([v('a', 30)], nen())
  const cuoiTuan = r.viec[0].lat.filter((l) => {
    const t = new Date(l.ngay + 'T00:00:00Z').getUTCDay()
    return t === 0 || t === 6
  })
  bang(cuoiTuan.length, 0, 'có lát rơi vào cuối tuần')
})

test('bật lamCuoiTuan thì xếp cả thứ bảy chủ nhật', () => {
  const r = xepLich([v('a', 30)], nen({ lamCuoiTuan: true }))
  bang(r.viec[0].lat.length, 5)
  bang(r.viec[0].han, themNgay(T2, 4))
})

test('nghỉ lễ toàn công ty bị bỏ qua', () => {
  const r = xepLich([v('a', 12)], nen({ ngayNghiChung: [themNgay(T2, 1)] }))
  bang(r.viec[0].lat.map((l) => l.ngay), [T2, themNgay(T2, 2)])
})

test('nghỉ phép riêng chỉ ảnh hưởng người đó', () => {
  const r = xepLich(
    [v('a', 6, { nguoi_lam_id: 'an' }), v('b', 6, { nguoi_lam_id: 'binh' })],
    nen({ ngayNghiRieng: { an: [T2] } }),
  )
  bang(r.viec[0].lat[0].ngay, themNgay(T2, 1), 'An nghỉ T2 nên phải sang T3')
  bang(r.viec[1].lat[0].ngay, T2, 'Bình không nghỉ nên vẫn làm T2')
})

console.log('\n=== 3. Phụ thuộc ===')

test('việc B bắt đầu sau khi A xong', () => {
  const r = xepLich(
    [v('b', 4, { phu_thuoc: ['a'] }), v('a', 6)],
    nen(),
  )
  const a = r.viec.find((x) => x.khoa === 'a')!
  const b = r.viec.find((x) => x.khoa === 'b')!
  dung(b.bat_dau! >= a.han!, `B bắt đầu ${b.bat_dau} mà A tới ${a.han} mới xong`)
})

test('chuỗi phụ thuộc 3 tầng xếp đúng thứ tự', () => {
  const r = xepLich(
    [v('c', 3, { phu_thuoc: ['b'] }), v('a', 6), v('b', 6, { phu_thuoc: ['a'] })],
    nen(),
  )
  const g = (k: string) => r.viec.find((x) => x.khoa === k)!
  dung(g('b').bat_dau! >= g('a').han!, 'B phải sau A')
  dung(g('c').bat_dau! >= g('b').han!, 'C phải sau B')
})

test('phụ thuộc vòng tròn được phát hiện và không treo máy', () => {
  const r = xepLich(
    [v('a', 3, { phu_thuoc: ['b'] }), v('b', 3, { phu_thuoc: ['a'] })],
    nen(),
  )
  const cb = r.canhBao.filter((c) => c.loai === 'vong_phu_thuoc')
  bang(cb.length > 0, true, 'phải báo vòng phụ thuộc')
  bang(r.viec.filter((x) => !x.treo).length, 2, 'vẫn xếp được cả hai việc')
})

test('phụ thuộc vào việc không tồn tại thì bỏ qua, không vỡ', () => {
  const r = xepLich([v('a', 3, { phu_thuoc: ['khong-co'] })], nen())
  bang(r.viec[0].treo, false)
})

console.log('\n=== 4. Hạn và cảnh báo ===')

test('xong trước hạn thì không cảnh báo', () => {
  const r = xepLich([v('a', 4, { han_mong_muon: themNgay(T2, 5) })], nen())
  bang(r.canhBao.filter((c) => c.loai === 'tre_han').length, 0)
})

test('trễ hạn thì báo đúng số ngày', () => {
  // 18 giờ cần 3 ngày (T2,T3,T4) nhưng hạn là T2
  const r = xepLich([v('a', 18, { han_mong_muon: T2 })], nen())
  const cb = r.canhBao.find((c) => c.loai === 'tre_han')!
  dung(!!cb, 'phải có cảnh báo trễ hạn')
  bang(cb.ngay_tre, 2)
})

test('quá tải báo số giờ còn thiếu, không chỉ báo trễ', () => {
  // An có 6 giờ/ngày. Hạn là T3 → sức chứa 12 giờ. Giao 20 giờ.
  const r = xepLich(
    [
      v('a', 10, { han_mong_muon: themNgay(T2, 1) }),
      v('b', 10, { han_mong_muon: themNgay(T2, 1) }),
    ],
    nen(),
  )
  const cb = r.canhBao.find((c) => c.loai === 'qua_tai')!
  dung(!!cb, 'phải có cảnh báo quá tải')
  bang(cb.nguoi_id, 'an')
  bang(cb.gio_thieu, 8, '20 giờ cần làm, sức chứa 12 → thiếu 8')
})

test('vượt mốc nghiệm thu thì báo', () => {
  const r = xepLich(
    [v('a', 30, { du_an_id: 'd1' })],
    nen({ mocHopDong: { d1: themNgay(T2, 1) } }),
  )
  bang(r.canhBao.filter((c) => c.loai === 'vuot_moc').length, 1)
})

console.log('\n=== 5. Dữ liệu thiếu hoặc sai ===')

test('việc không có giờ ước tính bị loại và báo rõ', () => {
  const r = xepLich([v('a', 0), v('b', 4)], nen())
  const cb = r.canhBao.find((c) => c.loai === 'du_lieu_sai')!
  dung(!!cb, 'phải báo dữ liệu sai')
  dung(cb.thong_diep.includes('định mức'), 'thông điệp phải chỉ ra cần gán định mức')
  bang(r.viec.length, 1, 'chỉ xếp việc hợp lệ')
})

test('gán cho người không tồn tại thì báo thiếu người', () => {
  const r = xepLich([v('a', 4, { nguoi_lam_id: 'ma' })], nen())
  bang(r.canhBao.filter((c) => c.loai === 'thieu_nguoi').length, 1)
  bang(r.viec.length, 0)
})

test('quỹ giờ bằng 0 thì treo việc chứ không lặp vô hạn', () => {
  const r = xepLich(
    [v('a', 4, { nguoi_lam_id: 'c' })],
    nen({ nguoi: [{ id: 'c', ho_ten: 'C', quy_gio_ngay: 0.0 }], soNgayToiDa: 30 }),
  )
  bang(r.viec[0].treo, true)
  bang(r.canhBao.filter((x) => x.loai === 'khong_xep_duoc').length, 1)
})

test('việc treo không chiếm giờ của người khác', () => {
  const r = xepLich(
    [v('a', 4, { nguoi_lam_id: 'c' }), v('b', 6, { nguoi_lam_id: 'c' })],
    nen({ nguoi: [{ id: 'c', ho_ten: 'C', quy_gio_ngay: 0 }], soNgayToiDa: 10 }),
  )
  bang(r.tai.filter((t) => t.gio > 0).length, 0, 'không được ghi giờ nào')
})

console.log('\n=== 6. Tự chọn người ===')

test('việc chưa gán thì giao cho người rảnh hơn', () => {
  const r = xepLich(
    [v('cu', 30, { nguoi_lam_id: 'an' }), v('moi', 4, { nguoi_lam_id: null })],
    nen(),
  )
  bang(r.viec.find((x) => x.khoa === 'moi')!.nguoi_lam_id, 'binh')
})

test('chỉ chọn trong nhóm ứng viên của dự án', () => {
  const r = xepLich(
    [v('x', 4, { nguoi_lam_id: null, du_an_id: 'd1' })],
    nen({ ungVien: { d1: ['binh'] } }),
  )
  bang(r.viec[0].nguoi_lam_id, 'binh')
})

test('dự án không có ai thì báo thiếu người', () => {
  const r = xepLich(
    [v('x', 4, { nguoi_lam_id: null, du_an_id: 'd1' })],
    nen({ ungVien: { d1: [] } }),
  )
  bang(r.canhBao.filter((c) => c.loai === 'thieu_nguoi').length, 1)
  bang(r.viec[0].treo, true)
})

console.log('\n=== 7. Giờ đã kín từ trước ===')

test('việc cũ đã chiếm chỗ thì việc mới né ra', () => {
  const r = xepLich(
    [v('a', 4)],
    nen({ gioDaDung: { an: { [T2]: 6 } } }),
  )
  bang(r.viec[0].lat[0].ngay, themNgay(T2, 1), 'T2 đã kín nên phải sang T3')
})

test('ngày kín một nửa thì dùng nốt phần còn lại', () => {
  const r = xepLich(
    [v('a', 4)],
    nen({ gioDaDung: { an: { [T2]: 4 } } }),
  )
  bang(r.viec[0].lat, [{ ngay: T2, gio: 2 }, { ngay: themNgay(T2, 1), gio: 2 }])
})

console.log('\n=== 8. Thứ tự ưu tiên ===')

test('việc gấp hơn được xếp trước', () => {
  const r = xepLich(
    [
      v('thong-tha', 6, { han_mong_muon: themNgay(T2, 20) }),
      v('gap', 6, { han_mong_muon: themNgay(T2, 1) }),
    ],
    nen(),
  )
  bang(r.viec.find((x) => x.khoa === 'gap')!.bat_dau, T2)
})

test('cùng hạn thì ưu tiên số nhỏ đứng trước', () => {
  const h = themNgay(T2, 3)
  const r = xepLich(
    [
      v('thap', 6, { han_mong_muon: h, uu_tien: 5 }),
      v('cao', 6, { han_mong_muon: h, uu_tien: 1 }),
    ],
    nen(),
  )
  bang(r.viec.find((x) => x.khoa === 'cao')!.bat_dau, T2)
})

test('kết quả ổn định: chạy hai lần cho ra lịch giống nhau', () => {
  const ds = [v('a', 7), v('b', 3), v('c', 11, { phu_thuoc: ['a'] })]
  const r1 = xepLich(ds, nen())
  const r2 = xepLich(ds, nen())
  bang(JSON.stringify(r1.viec), JSON.stringify(r2.viec))
})

console.log('\n=== 9. Kịch bản thật: kế hoạch tuần 4 dự án ===')

test('15 việc, 2 người, không ngày nào vượt quỹ giờ', () => {
  const ds: ViecCanXep[] = []
  for (let i = 0; i < 15; i++) {
    ds.push(v(`v${i}`, 2 + (i % 4), {
      nguoi_lam_id: null,
      du_an_id: `d${i % 4}`,
      han_mong_muon: themNgay(T2, 4),
      uu_tien: (i % 5) + 1,
    }))
  }
  const r = xepLich(ds, nen())
  bang(r.viec.filter((x) => x.treo).length, 0, 'không việc nào bị treo')

  const theoNguoiNgay = new Map<string, number>()
  for (const x of r.viec)
    for (const l of x.lat) {
      const k = `${x.nguoi_lam_id}|${l.ngay}`
      theoNguoiNgay.set(k, (theoNguoiNgay.get(k) ?? 0) + l.gio)
    }
  for (const [k, gio] of theoNguoiNgay)
    dung(gio <= 6.0001, `${k} bị nhét ${gio} giờ, quá quỹ 6`)

  const tongVao = ds.reduce((s, x) => s + x.gio_uoc, 0)
  const tongRa = r.viec.reduce((s, x) => s + x.lat.reduce((t, l) => t + l.gio, 0), 0)
  bang(Math.round(tongRa * 10) / 10, tongVao, 'tổng giờ phải khớp')
})

test('danh sách rỗng không làm vỡ', () => {
  const r = xepLich([], nen())
  bang(r.viec.length, 0)
  bang(r.canhBao.length, 0)
})

console.log(`\n===== ${pass} pass / ${fail} fail =====`)
if (fail) {
  console.log('\nChi tiết lỗi:')
  loi.forEach((l) => console.log(' - ' + l))
  process.exit(1)
}
