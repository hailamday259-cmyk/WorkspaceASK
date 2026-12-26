/**
 * Chuyển dữ liệu thật trong CSDL sang đúng hình dạng mà các màn dựng từ bản mẫu
 * đang chờ. Làm vậy để không phải viết lại toàn bộ phần hiển thị — thứ đã chạy
 * và đã xem được — mà vẫn bỏ được dữ liệu mẫu.
 *
 * Mọi hàm ở đây đều thuần: vào gì ra nấy, không gọi mạng, nên kiểm được bằng
 * test. Quy tắc chung: KHÔNG bịa. Thiếu thì để trống hoặc ghi "chưa có", không
 * đoán, không lấy số mặc định trông như số thật.
 */

import type {
  BaiHoc, ChuanSkill, DinhMucViec, DuAn, Kpi, KpiThucTe, Nguoi, Viec,
} from './database.types'

export const NHAN_TRANG_THAI: Record<string, string> = {
  chua_lam: 'Chưa làm', dang_lam: 'Người đang làm', ai_dang_chay: 'AI đang chạy',
  cho_nguoi: 'Chờ người', dang_dung: 'Đang dừng', xong: 'Xong', huy: 'Huỷ',
}

/* ------------------------------------------------------------- Bảng việc */

export interface TaskHinh {
  code: string; name: string; group: string; owner: string
  start: number; end: number; status: string; sub?: boolean; flow?: string
  /** id thật của việc trong CSDL. Thiếu ở dữ liệu mẫu chế độ demo. */
  id?: string
  /** Mã bước chuẩn. Có mã thì mới biết AI làm được bước này hay không. */
  chuan_ma?: string | null
  /** Ai được giao, theo id — để biết người đang xem có phải người làm không. */
  nguoi_lam_id?: string | null
  /** Việc có ngày, nhưng ngày ấy nằm ngoài khoảng đang vẽ. */
  ngoaiKhoang?: boolean
}

/** Số ngày của tháng chứa `moc` (chuỗi YYYY-MM-DD hoặc Date). */
export function soNgayTrongThang(nam: number, thang: number): number {
  return new Date(nam, thang, 0).getDate()
}

/**
 * Cột của một ngày trong khoảng, đếm từ 1.
 *
 * Ngày nằm ngoài khoảng thì KẸP vào mép và báo `ngoai: true`. Kẹp ở đây
 * đúng, khác với bản cũ: một việc chạy 28/11 → 4/1 thì nó THẬT SỰ phủ hết
 * tháng 12, nên vẽ kín khoảng là đúng. Cái sai của bản cũ là kẹp một việc
 * CHỈ CÓ hạn 15/1 vào ngày 31/12 — việc ấy không hề diễn ra trong tháng 12.
 * Nay khoảng vẽ đã chạy theo công việc nên chuyện đó chỉ còn xảy ra khi
 * khoảng bị chặn bởi TOI_DA_NGAY, và lúc ấy cờ `ngoai` để màn hình nói ra.
 */
function cotCuaNgay(
  iso: string | null, tu: string, soNgay: number,
): { cot: number; ngoai: boolean } | null {
  if (!iso) return null
  const d = new Date(iso + 'T00:00:00')
  const m = new Date(tu + 'T00:00:00')
  if (Number.isNaN(d.getTime()) || Number.isNaN(m.getTime())) return null
  const c = Math.round((d.getTime() - m.getTime()) / 86_400_000) + 1
  if (c < 1) return { cot: 1, ngoai: true }
  if (c > soNgay) return { cot: soNgay, ngoai: true }
  return { cot: c, ngoai: false }
}

/** Cộng `n` ngày vào một ngày ISO. */
function themNgay(iso: string, n: number): string {
  const d = new Date(iso + 'T00:00:00')
  d.setDate(d.getDate() + n)
  return d.toISOString().slice(0, 10)
}

export interface KhoangXem {
  /** Ngày đầu khoảng, dạng YYYY-MM-DD. */
  tu: string
  /** Số cột ngày. */
  soNgay: number
}

/** Trần số ngày vẽ được. Quá dài thì mỗi ngày mỏng tới mức không đọc nổi. */
export const TOI_DA_NGAY = 186

/**
 * Khoảng thời gian mà bảng việc nên vẽ: CHẠY THEO CÔNG VIỆC, không theo
 * tháng của đồng hồ.
 *
 * Vì sao phải đổi: bản cũ đóng cứng đúng tháng hiện tại, và việc nằm ngoài
 * tháng bị KẸP VÀO MÉP cho "khỏi biến mất". Nhưng kẹp vào mép thì bảng nói
 * sai: AI soạn lịch tháng 1/2027, bảng tháng 12/2026 vẽ tất cả thành một
 * cụm xám ở ngày 31 — trông như cả 71 việc cùng hạn một ngày. Không vẽ còn
 * đỡ hơn vẽ sai.
 *
 * Luôn phủ cả tháng hiện tại, để vạch "hôm nay" có chỗ đứng kể cả khi mọi
 * việc đều ở tương lai.
 */
export function khoangViec(ds: Viec[], homNay: Date): KhoangXem {
  const moc: string[] = []
  for (const v of ds) {
    if (v.bat_dau) moc.push(v.bat_dau)
    if (v.han) moc.push(v.han)
  }
  const nam = homNay.getFullYear()
  const thang = homNay.getMonth() + 1
  const dauThang = `${nam}-${String(thang).padStart(2, '0')}-01`
  const cuoiThang = `${nam}-${String(thang).padStart(2, '0')}-${soNgayTrongThang(nam, thang)}`
  moc.push(dauThang, cuoiThang)

  const hopLe = moc.filter((x) => !Number.isNaN(new Date(x + 'T00:00:00').getTime())).sort()
  const dau = hopLe[0]
  const cuoi = hopLe[hopLe.length - 1]

  // Mở rộng ra đầu và cuối THÁNG, để hàng tiêu đề đọc ra tháng chứ không
  // phải một khoảng lẻ bắt đầu từ ngày 7.
  const d0 = new Date(dau + 'T00:00:00')
  const tu = `${d0.getFullYear()}-${String(d0.getMonth() + 1).padStart(2, '0')}-01`
  const d1 = new Date(cuoi + 'T00:00:00')
  const het = soNgayTrongThang(d1.getFullYear(), d1.getMonth() + 1)
  const den = `${d1.getFullYear()}-${String(d1.getMonth() + 1).padStart(2, '0')}-${het}`

  const soNgay = Math.round(
    (new Date(den + 'T00:00:00').getTime() - new Date(tu + 'T00:00:00').getTime()) / 86_400_000,
  ) + 1
  return { tu, soNgay: Math.min(TOI_DA_NGAY, Math.max(1, soNgay)) }
}

/** Nhãn từng tháng trong khoảng, để vẽ hàng tiêu đề gộp theo tháng. */
export function thangTrongKhoang(k: KhoangXem): { nhan: string; soNgay: number }[] {
  const ra: { nhan: string; soNgay: number }[] = []
  for (let i = 0; i < k.soNgay; i++) {
    const d = new Date(themNgay(k.tu, i) + 'T00:00:00')
    const nhan = `Tháng ${d.getMonth() + 1}/${d.getFullYear()}`
    const cuoi = ra[ra.length - 1]
    if (cuoi && cuoi.nhan === nhan) cuoi.soNgay++
    else ra.push({ nhan, soNgay: 1 })
  }
  return ra
}

/** Số ngày trong tháng của cột thứ `i` (đếm từ 1) — để vẽ nhãn ngày. */
export function ngayCuaCot(k: KhoangXem, i: number): number {
  return new Date(themNgay(k.tu, i - 1) + 'T00:00:00').getDate()
}

export function viecThanhTask(
  ds: Viec[], nguoi: Nguoi[], dinhMuc: DinhMucViec[], k: KhoangXem,
): TaskHinh[] {
  const tenNguoi = new Map(nguoi.map((n) => [n.id, n.ho_ten]))
  const tenNhom = new Map(dinhMuc.map((d) => [d.id, d.ten]))

  return ds.map((v) => {
    const cbd = cotCuaNgay(v.bat_dau, k.tu, k.soNgay)
    const chan = cotCuaNgay(v.han, k.tu, k.soNgay)
    const bd = cbd?.cot ?? null
    const han = chan?.cot ?? null
    // Chưa có ngày nào thì vẽ đúng một ô ở cột 1 — không kéo dài cả khoảng
    // để khỏi trông như một việc dài ngày.
    const start = bd ?? han ?? 1
    const end = Math.min(k.soNgay, Math.max(start, han ?? bd ?? start))
    // Có ngày mà ngày ấy nằm NGOÀI khoảng vẽ: đánh dấu, để màn hình nói ra
    // thay vì lặng lẽ vẽ sai chỗ.
    const ngoaiKhoang = !!cbd?.ngoai || !!chan?.ngoai
    return {
      code: v.ma ?? v.id.slice(0, 8),
      name: v.ten,
      group: (v.dinh_muc_id && tenNhom.get(v.dinh_muc_id)) || 'Chưa phân nhóm',
      owner: (v.nguoi_lam_id && tenNguoi.get(v.nguoi_lam_id)) || 'Chưa giao',
      start, end,
      status: v.trang_thai,
      // Việc con = việc có cha.
      sub: v.viec_cha_id ? true : undefined,
      id: v.id,
      chuan_ma: v.chuan_ma,
      nguoi_lam_id: v.nguoi_lam_id,
      ngoaiKhoang: ngoaiKhoang || undefined,
    }
  })
}

export function nguoiTrongViec(ds: TaskHinh[]): string[] {
  return ['Mọi người', ...Array.from(new Set(ds.map((t) => t.owner))).sort()]
}

/* ------------------------------------------------------------------ KPI */

export interface TheKpi {
  code: string; name: string; actual: number; target: number
  unit: string; milestone: string
}

/** Lấy số thực tế mới nhất của từng KPI. Chưa nhập kỳ nào thì actual = 0 và
 *  `chuaCoSo` = true, để màn hình nói "chưa nhập" thay vì hiện số 0 như thật. */
export function kpiThanhThe(
  ds: Kpi[], thucTe: KpiThucTe[],
): (TheKpi & { chuaCoSo: boolean })[] {
  const moiNhat = new Map<string, KpiThucTe>()
  for (const t of thucTe) {
    const cu = moiNhat.get(t.kpi_id)
    if (!cu || t.ky > cu.ky) moiNhat.set(t.kpi_id, t)
  }
  return ds.map((k, i) => {
    const t = moiNhat.get(k.id)
    return {
      code: `K${i + 1}`,
      name: k.ten,
      actual: t ? Number(t.gia_tri) : 0,
      target: Number(k.muc_tieu_cuoi ?? k.muc_tieu_thang ?? 0),
      unit: k.don_vi ?? '',
      milestone: k.moc ?? '—',
      chuaCoSo: !t,
    }
  })
}

export interface DongKpi {
  contract: string; project: string; pic: string; type: string; phase: string
  warn: string; kpi: string; unit: string; target: number; actual: number
  progress: number; chuaCoSo: boolean
}

export function kpiThanhDong(
  ds: Kpi[], thucTe: KpiThucTe[], duAn: DuAn[], nguoi: Nguoi[],
): DongKpi[] {
  const theo = new Map(duAn.map((d) => [d.id, d]))
  const ten = new Map(nguoi.map((n) => [n.id, n.ho_ten]))
  return kpiThanhThe(ds, thucTe).map((t, i) => {
    const k = ds[i]
    const d = theo.get(k.du_an_id)
    const target = t.target
    const progress = target > 0 ? Math.round((t.actual / target) * 100) : 0
    return {
      contract: d?.so_hop_dong || '— chưa nhập —',
      project: d?.ten ?? '—',
      pic: (d?.phu_trach_id && ten.get(d.phu_trach_id)) || 'Chưa giao',
      type: d?.loai === 'duy_tri' ? 'Duy trì' : 'Đẩy',
      phase: k.moc ?? '—',
      warn: t.chuaCoSo ? 'Chưa nhập số' : progress >= 100 ? 'Đạt' : 'Cần theo dõi',
      kpi: k.ten,
      unit: k.don_vi ?? '',
      target, actual: t.actual, progress, chuaCoSo: t.chuaCoSo,
    }
  })
}

/* ------------------------------------------------------ Trang chủ, báo cáo */

export interface ThongKeViec {
  tong: number; xong: number; dangLam: number; choNguoi: number
  chuaLam: number; aiChay: number; tre: number
}

/** Trễ = có hạn, hạn đã qua, mà chưa xong. Không phải một trạng thái trong CSDL. */
export function demViec(ds: Viec[], homNay: string): ThongKeViec {
  const d = { tong: ds.length, xong: 0, dangLam: 0, choNguoi: 0, chuaLam: 0, aiChay: 0, tre: 0 }
  for (const v of ds) {
    if (v.trang_thai === 'xong') d.xong++
    else if (v.trang_thai === 'dang_lam') d.dangLam++
    else if (v.trang_thai === 'cho_nguoi') d.choNguoi++
    else if (v.trang_thai === 'ai_dang_chay') d.aiChay++
    else if (v.trang_thai === 'chua_lam') d.chuaLam++
    if (v.trang_thai !== 'xong' && v.trang_thai !== 'huy' && v.han && v.han < homNay) d.tre++
  }
  return d
}

export interface DongDuAn {
  code: string; name: string; pic: string; kind: string
  tong: number; xong: number; tre: number; pct: number
}

export function duAnThanhDong(duAn: DuAn[], viec: Viec[], nguoi: Nguoi[], homNay: string): DongDuAn[] {
  const ten = new Map(nguoi.map((n) => [n.id, n.ho_ten]))
  return duAn.map((d) => {
    const cua = viec.filter((v) => v.du_an_id === d.id)
    const dem = demViec(cua, homNay)
    return {
      code: d.ma, name: d.ten,
      pic: (d.phu_trach_id && ten.get(d.phu_trach_id)) || 'Chưa giao',
      kind: d.loai === 'duy_tri' ? 'Duy trì' : 'Đẩy',
      tong: dem.tong, xong: dem.xong, tre: dem.tre,
      pct: dem.tong ? Math.round((dem.xong / dem.tong) * 100) : 0,
    }
  })
}

/* ---------------------------------------------------------- Kho skill */

export interface TheSkill {
  ma: string; ten: string; soLuat: number; phienBan: number; dangDung: boolean
}

export function chuanThanhThe(ds: ChuanSkill[], baiHoc: BaiHoc[]): TheSkill[] {
  const dem = new Map<string, number>()
  for (const b of baiHoc) {
    if (b.trang_thai !== 'dang_dung' || !b.chuan_ma) continue
    dem.set(b.chuan_ma, (dem.get(b.chuan_ma) ?? 0) + 1)
  }
  return ds.map((c) => ({
    ma: c.ma, ten: c.ten, soLuat: dem.get(c.ma) ?? 0,
    phienBan: c.phien_ban, dangDung: c.dang_dung,
  }))
}

/* --------------------------------------------- Quản trị mục tiêu (dashboard) */

export interface DongBangKpi {
  name: string; contract: string; pic: string; kind: string
  /** % đạt so với mục tiêu tháng. null = chưa nhập số thực tế. */
  month: number | null
  /** % đạt so với mục tiêu cuối hợp đồng. */
  final: number | null
  /** % thời gian hợp đồng đã trôi qua. null = chưa khai ngày. */
  elapsed: number | null
  elapsedLabel: string; phase: string; date: string; due: string; late: boolean
}

function phanTram(duoc: number, muc: number | null): number | null {
  if (muc === null || muc === 0) return null
  return Math.round((duoc / muc) * 100)
}

/** Số ngày từ a đến b (a, b dạng YYYY-MM-DD). */
export function soNgay(a: string, b: string): number {
  const ms = new Date(b + 'T00:00:00').getTime() - new Date(a + 'T00:00:00').getTime()
  return Math.round(ms / 86400000)
}

export function duAnThanhBangKpi(
  duAn: DuAn[], kpi: Kpi[], thucTe: KpiThucTe[], nguoi: Nguoi[], homNay: string,
): DongBangKpi[] {
  const ten = new Map(nguoi.map((n) => [n.id, n.ho_ten]))
  const moiNhat = new Map<string, KpiThucTe>()
  for (const t of thucTe) {
    const cu = moiNhat.get(t.kpi_id)
    if (!cu || t.ky > cu.ky) moiNhat.set(t.kpi_id, t)
  }

  return duAn.map((d) => {
    const cua = kpi.filter((k) => k.du_an_id === d.id)
    // Lấy trung bình % đạt của các KPI ĐÃ CÓ SỐ. Không có KPI nào có số thì
    // null — không quy về 0, vì 0 nghĩa là "đo được và bằng không".
    const pcThang: number[] = []
    const pcCuoi: number[] = []
    for (const k of cua) {
      const t = moiNhat.get(k.id)
      if (!t) continue
      const a = phanTram(Number(t.gia_tri), k.muc_tieu_thang === null ? null : Number(k.muc_tieu_thang))
      const b = phanTram(Number(t.gia_tri), k.muc_tieu_cuoi === null ? null : Number(k.muc_tieu_cuoi))
      if (a !== null) pcThang.push(a)
      if (b !== null) pcCuoi.push(b)
    }
    const tb = (xs: number[]) => (xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : null)

    let elapsed: number | null = null
    let elapsedLabel = ''
    let due = ''
    let late = false
    if (d.ngay_bat_dau && d.ngay_ket_thuc) {
      const tong = soNgay(d.ngay_bat_dau, d.ngay_ket_thuc)
      const qua = soNgay(d.ngay_bat_dau, homNay)
      elapsed = tong > 0 ? Math.max(0, Math.min(100, Math.round((qua / tong) * 100))) : null
      elapsedLabel = `${Math.max(0, qua)}/${tong} ngày`
      const conLai = soNgay(homNay, d.ngay_ket_thuc)
      late = conLai < 0
      due = late ? `quá ${-conLai} ngày` : `còn ${conLai} ngày`
    }

    return {
      name: d.ten,
      contract: d.so_hop_dong || '— chưa nhập —',
      pic: (d.phu_trach_id && ten.get(d.phu_trach_id)) || 'Chưa giao',
      kind: d.loai === 'duy_tri' ? 'Duy trì' : 'Đẩy',
      month: tb(pcThang), final: tb(pcCuoi),
      elapsed, elapsedLabel,
      phase: cua.find((k) => k.moc)?.moc ?? '',
      date: d.ngay_ket_thuc ?? '',
      due, late,
    }
  })
}

export function nhomTheoMucDat(ds: DongBangKpi[]) {
  const n = { vuot: 0, dung: 0, gan: 0, chua: 0, chuaCoSo: 0 }
  for (const p of ds) {
    if (p.month === null) n.chuaCoSo++
    else if (p.month >= 110) n.vuot++
    else if (p.month >= 100) n.dung++
    else if (p.month >= 80) n.gan++
    else n.chua++
  }
  return n
}

/** Trung vị % đạt tháng của các dự án CÓ số. null khi chưa dự án nào có số. */
export function trungViMucDat(ds: DongBangKpi[]): number | null {
  const xs = ds.map((p) => p.month).filter((x): x is number => x !== null).sort((a, b) => a - b)
  if (!xs.length) return null
  const g = Math.floor(xs.length / 2)
  return xs.length % 2 ? xs[g] : Math.round((xs[g - 1] + xs[g]) / 2)
}

/** Dự án chậm: % KPI cuối thấp hơn % thời gian đã trôi quá 10 điểm. */
export function duAnChamTienDo(ds: DongBangKpi[]): DongBangKpi[] {
  return ds.filter((p) => p.final !== null && p.elapsed !== null && p.elapsed - p.final > 10)
}

/* ------------------------------------------------------- Phòng làm việc */

export interface PhongHinh {
  name: string; project: string; open: number; running: number; waiting: number
}

/** Mỗi "phòng" là một nhóm việc (định mức) trong một dự án. Số liệu đếm từ
 *  chính bảng việc, không phải con số chép tay. */
export function phongTheoNhom(
  viec: Viec[], duAn: DuAn[], dinhMuc: DinhMucViec[],
): PhongHinh[] {
  const tenDuAn = new Map(duAn.map((d) => [d.id, d.ten]))
  const tenNhom = new Map(dinhMuc.map((d) => [d.id, d.ten]))
  const go = new Map<string, PhongHinh>()
  for (const v of viec) {
    if (v.trang_thai === 'huy') continue
    const nhom = (v.dinh_muc_id && tenNhom.get(v.dinh_muc_id)) || 'Chưa phân nhóm'
    const da = (v.du_an_id && tenDuAn.get(v.du_an_id)) || 'Không thuộc dự án'
    const khoa = `${nhom}\u0000${da}`
    const p = go.get(khoa) ?? { name: nhom, project: da, open: 0, running: 0, waiting: 0 }
    if (v.trang_thai !== 'xong') p.open++
    if (v.trang_thai === 'ai_dang_chay') p.running++
    if (v.trang_thai === 'cho_nguoi') p.waiting++
    go.set(khoa, p)
  }
  return [...go.values()].sort((a, b) => b.open - a.open || a.name.localeCompare(b.name))
}
