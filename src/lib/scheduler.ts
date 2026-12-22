/**
 * Bộ xếp lịch — code thuần, KHÔNG gọi LLM.
 *
 * Vì sao tách khỏi agent: mô hình ngôn ngữ hiểu câu rất giỏi nhưng tính
 * ràng buộc rất tệ — nó sẵn sàng nhét 14 giờ việc vào một ngày 8 giờ mà
 * không thấy sai. Việc "xếp vào ô nào" phải do code thường làm, có ràng
 * buộc cứng và kiểm chứng được.
 *
 * Nguyên tắc: KHÔNG BAO GIỜ nhét quá quỹ giờ. Nếu không vừa thì đẩy sang
 * ngày sau và báo cảnh báo, chứ không ép.
 */

import { laCuoiTuan, lonNhat, themNgay, type Ngay } from './ngay'

/* ------------------------------------------------------------- đầu vào */

export interface NguoiLich {
  id: string
  ho_ten: string
  /** Giờ làm việc thực tế mỗi ngày. */
  quy_gio_ngay: number
}

export interface ViecCanXep {
  /** Khoá tạm, chỉ có nghĩa trong một lần xếp. */
  khoa: string
  ten: string
  gio_uoc: number
  /** null = chưa gán, bộ xếp tự chọn người rảnh nhất. */
  nguoi_lam_id: string | null
  /** 1 gấp nhất … 5 thong thả. */
  uu_tien: number
  han_mong_muon?: Ngay | null
  /** Không được bắt đầu trước ngày này. */
  som_nhat?: Ngay | null
  /** Khoá của những việc phải xong trước. */
  phu_thuoc?: string[]
  du_an_id?: string | null
}

export interface ThamSoXep {
  /** Ngày bắt đầu xếp. */
  batDau: Ngay
  nguoi: NguoiLich[]
  /** Nghỉ toàn công ty: lễ, tết. */
  ngayNghiChung?: Ngay[]
  /** Nghỉ riêng từng người: nguoi_id → danh sách ngày. */
  ngayNghiRieng?: Record<string, Ngay[]>
  /** Mặc định false — thứ bảy, chủ nhật không xếp việc. */
  lamCuoiTuan?: boolean
  /** Giờ đã kín sẵn do việc cũ: nguoi_id → ngày → giờ. */
  gioDaDung?: Record<string, Record<Ngay, number>>
  /** Mốc nghiệm thu: du_an_id → ngày. Vượt mốc thì cảnh báo. */
  mocHopDong?: Record<string, Ngay>
  /** Ai được nhận việc của dự án nào: du_an_id → nguoi_id[].
   *  Thiếu thì mọi người đều là ứng viên. */
  ungVien?: Record<string, string[]>
  /** Trần số ngày dò tìm, tránh lặp vô hạn khi quỹ giờ quá nhỏ. */
  soNgayToiDa?: number
}

/* ------------------------------------------------------------- đầu ra */

export interface LatCat {
  ngay: Ngay
  gio: number
}

export interface ViecDaXep {
  khoa: string
  ten: string
  nguoi_lam_id: string | null
  bat_dau: Ngay | null
  han: Ngay | null
  gio_uoc: number
  /** Việc được rải ra từng ngày, mỗi lát là số giờ làm trong ngày đó. */
  lat: LatCat[]
  du_an_id: string | null
  uu_tien: number
  /** true khi không xếp nổi (thiếu người, hoặc quá trần số ngày). */
  treo: boolean
}

export type LoaiCanhBao =
  | 'vong_phu_thuoc'
  | 'thieu_nguoi'
  | 'tre_han'
  | 'qua_tai'
  | 'vuot_moc'
  | 'khong_xep_duoc'
  | 'du_lieu_sai'

export interface CanhBaoXep {
  loai: LoaiCanhBao
  thong_diep: string
  khoa_viec?: string
  nguoi_id?: string
  ngay?: Ngay
  /** Số giờ còn thiếu, với cảnh báo quá tải. */
  gio_thieu?: number
  /** Số ngày trễ, với cảnh báo trễ hạn. */
  ngay_tre?: number
}

export interface TaiNgay {
  nguoi_id: string
  ngay: Ngay
  gio: number
  quy: number
}

export interface KetQuaXep {
  viec: ViecDaXep[]
  canhBao: CanhBaoXep[]
  tai: TaiNgay[]
}

/* --------------------------------------------------------- phụ thuộc */

/** Sắp việc theo thứ tự phụ thuộc. Cạnh nào tạo thành vòng thì bỏ và báo. */
function sapTopo(
  dsViec: ViecCanXep[],
): { thuTu: ViecCanXep[]; vong: string[][] } {
  const theoKhoa = new Map(dsViec.map((v) => [v.khoa, v]))
  const trang = new Map<string, 0 | 1 | 2>() // 0 chưa thăm, 1 đang thăm, 2 xong
  const thuTu: ViecCanXep[] = []
  const vong: string[][] = []
  const duong: string[] = []

  function tham(khoa: string) {
    const tt = trang.get(khoa) ?? 0
    if (tt === 2) return
    if (tt === 1) {
      // gặp lại việc đang thăm → có vòng
      const i = duong.indexOf(khoa)
      vong.push(duong.slice(i >= 0 ? i : 0).concat(khoa))
      return
    }
    trang.set(khoa, 1)
    duong.push(khoa)
    const v = theoKhoa.get(khoa)
    for (const p of v?.phu_thuoc ?? []) {
      if (theoKhoa.has(p)) tham(p)
    }
    duong.pop()
    trang.set(khoa, 2)
    if (v) thuTu.push(v)
  }

  // Thăm theo thứ tự ưu tiên để kết quả ổn định giữa các lần chạy.
  const batDau = [...dsViec].sort(soSanh)
  for (const v of batDau) tham(v.khoa)
  return { thuTu, vong }
}

/** Gấp trước: hạn sớm hơn đứng trước, rồi ưu tiên cao hơn, rồi theo tên. */
function soSanh(a: ViecCanXep, b: ViecCanXep): number {
  const ha = a.han_mong_muon ?? '9999-12-31'
  const hb = b.han_mong_muon ?? '9999-12-31'
  if (ha !== hb) return ha < hb ? -1 : 1
  if (a.uu_tien !== b.uu_tien) return a.uu_tien - b.uu_tien
  return a.ten.localeCompare(b.ten, 'vi')
}

/* ------------------------------------------------------------- lịch */

/** Sổ ghi giờ còn trống của từng người theo từng ngày. */
class SoGio {
  private dung = new Map<string, Map<Ngay, number>>()
  private nghiRieng = new Map<string, Set<Ngay>>()

  private nguoi: Map<string, NguoiLich>
  private nghiChung: Set<Ngay>
  private lamCuoiTuan: boolean

  constructor(
    nguoi: Map<string, NguoiLich>,
    nghiChung: Set<Ngay>,
    lamCuoiTuan: boolean,
    gioDaDung?: Record<string, Record<Ngay, number>>,
    ngayNghiRieng?: Record<string, Ngay[]>,
  ) {
    this.nguoi = nguoi
    this.nghiChung = nghiChung
    this.lamCuoiTuan = lamCuoiTuan
    for (const [ng, theoNgay] of Object.entries(gioDaDung ?? {})) {
      this.dung.set(ng, new Map(Object.entries(theoNgay)))
    }
    for (const [ng, ds] of Object.entries(ngayNghiRieng ?? {})) {
      this.nghiRieng.set(ng, new Set(ds))
    }
  }

  lamDuoc(nguoiId: string, ngay: Ngay): boolean {
    if (this.nghiChung.has(ngay)) return false
    if (!this.lamCuoiTuan && laCuoiTuan(ngay)) return false
    if (this.nghiRieng.get(nguoiId)?.has(ngay)) return false
    return true
  }

  conLai(nguoiId: string, ngay: Ngay): number {
    if (!this.lamDuoc(nguoiId, ngay)) return 0
    const quy = this.nguoi.get(nguoiId)?.quy_gio_ngay ?? 0
    const daDung = this.dung.get(nguoiId)?.get(ngay) ?? 0
    return Math.max(0, quy - daDung)
  }

  ghi(nguoiId: string, ngay: Ngay, gio: number) {
    let m = this.dung.get(nguoiId)
    if (!m) {
      m = new Map()
      this.dung.set(nguoiId, m)
    }
    m.set(ngay, (m.get(ngay) ?? 0) + gio)
  }

  daDung(nguoiId: string, ngay: Ngay): number {
    return this.dung.get(nguoiId)?.get(ngay) ?? 0
  }

  moiNgayDaGhi(): TaiNgay[] {
    const kq: TaiNgay[] = []
    for (const [ng, m] of this.dung) {
      for (const [ngay, gio] of m) {
        kq.push({ nguoi_id: ng, ngay, gio, quy: this.nguoi.get(ng)?.quy_gio_ngay ?? 0 })
      }
    }
    return kq.sort((a, b) => (a.ngay === b.ngay ? a.nguoi_id.localeCompare(b.nguoi_id) : a.ngay < b.ngay ? -1 : 1))
  }

  /** Tổng giờ trống của một người từ ngày `tu` đến hết ngày `den`. */
  sucChua(nguoiId: string, tu: Ngay, den: Ngay): number {
    let tong = 0
    for (let d = tu; d <= den; d = themNgay(d, 1)) tong += this.conLai(nguoiId, d)
    return tong
  }
}

/* --------------------------------------------------------------- xếp */

export function xepLich(dsViec: ViecCanXep[], ts: ThamSoXep): KetQuaXep {
  const canhBao: CanhBaoXep[] = []
  const soNgayToiDa = ts.soNgayToiDa ?? 365
  const nguoi = new Map(ts.nguoi.map((n) => [n.id, n]))

  // Dữ liệu sai thì loại ra, báo rõ, và vẫn xếp phần còn lại.
  const hopLe: ViecCanXep[] = []
  for (const v of dsViec) {
    if (!(v.gio_uoc > 0)) {
      canhBao.push({
        loai: 'du_lieu_sai',
        khoa_viec: v.khoa,
        thong_diep: `«${v.ten}» không có số giờ ước tính nên không xếp được. Gán định mức cho loại việc này trước.`,
      })
      continue
    }
    if (v.nguoi_lam_id && !nguoi.has(v.nguoi_lam_id)) {
      canhBao.push({
        loai: 'thieu_nguoi',
        khoa_viec: v.khoa,
        thong_diep: `«${v.ten}» gán cho người không có trong danh sách nhân sự.`,
      })
      continue
    }
    hopLe.push(v)
  }

  const { thuTu, vong } = sapTopo(hopLe)
  for (const c of vong) {
    const ten = c.map((k) => hopLe.find((v) => v.khoa === k)?.ten ?? k)
    canhBao.push({
      loai: 'vong_phu_thuoc',
      thong_diep: `Các việc phụ thuộc vòng tròn nên không biết làm cái nào trước: ${ten.join(' → ')}. Đã bỏ qua ràng buộc gây vòng.`,
    })
  }

  const so = new SoGio(
    nguoi,
    new Set(ts.ngayNghiChung ?? []),
    ts.lamCuoiTuan ?? false,
    ts.gioDaDung,
    ts.ngayNghiRieng,
  )

  const ketThuc = new Map<string, Ngay>() // khoa → ngày việc đó xong
  const daXep = new Map<string, ViecDaXep>()

  for (const v of thuTu) {
    // Sớm nhất có thể: sau ngày bắt đầu, sau ngày cho phép, sau mọi phụ thuộc.
    const sauPhuThuoc = (v.phu_thuoc ?? [])
      .map((k) => ketThuc.get(k))
      .filter((d): d is Ngay => !!d)
    const som = lonNhat(ts.batDau, v.som_nhat, ...sauPhuThuoc) ?? ts.batDau

    const ai = chonNguoi(v, nguoi, so, som, ts)
    if (!ai) {
      canhBao.push({
        loai: 'thieu_nguoi',
        khoa_viec: v.khoa,
        thong_diep: `«${v.ten}» chưa có ai nhận. Thêm người vào dự án hoặc gán tay.`,
      })
      daXep.set(v.khoa, treoViec(v))
      continue
    }

    const lat: LatCat[] = []
    let con = v.gio_uoc
    let ngay = som
    let dem = 0
    while (con > 0.0001 && dem < soNgayToiDa) {
      const trong = so.conLai(ai, ngay)
      if (trong > 0) {
        const lam = Math.min(trong, con)
        so.ghi(ai, ngay, lam)
        lat.push({ ngay, gio: lam })
        con -= lam
      }
      if (con > 0.0001) ngay = themNgay(ngay, 1)
      dem++
    }

    if (con > 0.0001) {
      canhBao.push({
        loai: 'khong_xep_duoc',
        khoa_viec: v.khoa,
        nguoi_id: ai,
        thong_diep: `«${v.ten}» không xếp nổi trong ${soNgayToiDa} ngày. Quỹ giờ quá nhỏ so với khối lượng.`,
      })
      // trả lại giờ đã chiếm để không làm hỏng lịch của việc khác
      for (const l of lat) so.ghi(ai, l.ngay, -l.gio)
      daXep.set(v.khoa, treoViec(v))
      continue
    }

    const batDau = lat[0]!.ngay
    const han = lat[lat.length - 1]!.ngay
    ketThuc.set(v.khoa, han)
    daXep.set(v.khoa, {
      khoa: v.khoa,
      ten: v.ten,
      nguoi_lam_id: ai,
      bat_dau: batDau,
      han,
      gio_uoc: v.gio_uoc,
      lat,
      du_an_id: v.du_an_id ?? null,
      uu_tien: v.uu_tien,
      treo: false,
    })

    if (v.han_mong_muon && han > v.han_mong_muon) {
      const tre = Math.round(
        (new Date(han + 'T00:00:00Z').getTime() -
          new Date(v.han_mong_muon + 'T00:00:00Z').getTime()) / 86_400_000,
      )
      canhBao.push({
        loai: 'tre_han',
        khoa_viec: v.khoa,
        nguoi_id: ai,
        ngay: han,
        ngay_tre: tre,
        thong_diep: `«${v.ten}» xong ngày ${han}, trễ ${tre} ngày so với hạn ${v.han_mong_muon}.`,
      })
    }

    const moc = v.du_an_id ? ts.mocHopDong?.[v.du_an_id] : undefined
    if (moc && han > moc) {
      canhBao.push({
        loai: 'vuot_moc',
        khoa_viec: v.khoa,
        ngay: han,
        thong_diep: `«${v.ten}» xong ngày ${han}, vượt mốc nghiệm thu ${moc}.`,
      })
    }
  }

  canhBao.push(...tinhQuaTai(thuTu, daXep, so, ts, nguoi))

  // Giữ nguyên thứ tự đầu vào cho dễ đối chiếu.
  const viec = dsViec
    .map((v) => daXep.get(v.khoa))
    .filter((v): v is ViecDaXep => !!v)

  return { viec, canhBao, tai: so.moiNgayDaGhi() }
}

function treoViec(v: ViecCanXep): ViecDaXep {
  return {
    khoa: v.khoa,
    ten: v.ten,
    nguoi_lam_id: v.nguoi_lam_id,
    bat_dau: null,
    han: null,
    gio_uoc: v.gio_uoc,
    lat: [],
    du_an_id: v.du_an_id ?? null,
    uu_tien: v.uu_tien,
    treo: true,
  }
}

/** Người đã gán thì giữ. Chưa gán thì chọn người rảnh nhất trong nhóm ứng viên. */
function chonNguoi(
  v: ViecCanXep,
  nguoi: Map<string, NguoiLich>,
  so: SoGio,
  som: Ngay,
  ts: ThamSoXep,
): string | null {
  if (v.nguoi_lam_id) return v.nguoi_lam_id
  const ds = v.du_an_id ? ts.ungVien?.[v.du_an_id] : undefined
  const ungVien = (ds ?? [...nguoi.keys()]).filter((id) => nguoi.has(id))
  if (!ungVien.length) return null

  // Rảnh nhất = nhiều giờ trống nhất trong 14 ngày tới kể từ ngày sớm nhất.
  const den = themNgay(som, 13)
  let tot: string | null = null
  let nhieuNhat = -1
  for (const id of ungVien) {
    const trong = so.sucChua(id, som, den)
    if (trong > nhieuNhat) {
      nhieuNhat = trong
      tot = id
    }
  }
  return nhieuNhat > 0 ? tot : (tot ?? null)
}

/**
 * Quá tải = trong khoảng từ hôm xếp tới hạn mong muốn, tổng giờ người đó
 * phải làm vượt quá sức chứa. Báo số giờ còn thiếu, để người duyệt biết
 * cần dời bao nhiêu chứ không chỉ biết "bị trễ".
 */
function tinhQuaTai(
  thuTu: ViecCanXep[],
  daXep: Map<string, ViecDaXep>,
  so: SoGio,
  ts: ThamSoXep,
  nguoi: Map<string, NguoiLich>,
): CanhBaoXep[] {
  const canHan = new Map<string, Map<Ngay, number>>() // nguoi → hạn → giờ cần
  for (const v of thuTu) {
    const x = daXep.get(v.khoa)
    if (!x || !x.nguoi_lam_id || !v.han_mong_muon) continue
    let m = canHan.get(x.nguoi_lam_id)
    if (!m) {
      m = new Map()
      canHan.set(x.nguoi_lam_id, m)
    }
    m.set(v.han_mong_muon, (m.get(v.han_mong_muon) ?? 0) + v.gio_uoc)
  }

  const kq: CanhBaoXep[] = []
  for (const [nguoiId, theoHan] of canHan) {
    const hans = [...theoHan.keys()].sort()
    let congDon = 0
    for (const han of hans) {
      congDon += theoHan.get(han)!
      // sức chứa gốc, chưa trừ phần việc lần xếp này đã chiếm
      let suc = 0
      for (let d = ts.batDau; d <= han; d = themNgay(d, 1)) {
        if (!so.lamDuoc(nguoiId, d)) continue
        suc += nguoi.get(nguoiId)?.quy_gio_ngay ?? 0
      }
      // trừ phần đã kín từ trước lần xếp này
      const daKin = tongDaKinTruoc(ts, nguoiId, han)
      const thuc = Math.max(0, suc - daKin)
      if (congDon > thuc + 0.0001) {
        kq.push({
          loai: 'qua_tai',
          nguoi_id: nguoiId,
          ngay: han,
          gio_thieu: Math.round((congDon - thuc) * 10) / 10,
          thong_diep:
            `${nguoi.get(nguoiId)?.ho_ten ?? nguoiId} thiếu ` +
            `${Math.round((congDon - thuc) * 10) / 10} giờ để kịp hết việc trước ${han}.`,
        })
        break // mỗi người báo một lần, ở mốc sớm nhất bị vỡ
      }
    }
  }
  return kq
}

function tongDaKinTruoc(ts: ThamSoXep, nguoiId: string, den: Ngay): number {
  const m = ts.gioDaDung?.[nguoiId]
  if (!m) return 0
  let t = 0
  for (const [ngay, gio] of Object.entries(m)) {
    if (ngay >= ts.batDau && ngay <= den) t += gio
  }
  return t
}
