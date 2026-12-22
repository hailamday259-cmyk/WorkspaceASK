/**
 * Cầu nối giữa dữ liệu Supabase và bộ xếp lịch.
 *
 * Luồng: gom dữ liệu thật → chạy xepLich (code thuần) → ghi thành ĐỀ XUẤT
 * ở bảng de_xuat_lich, trạng thái cho_duyet.
 *
 * Bộ xếp lịch KHÔNG ghi thẳng vào bảng viec. Lịch chỉ thành thật khi quản
 * lý hoặc quản trị bấm duyệt — RLS cũng chặn đúng ở chỗ đó. Lý do: một
 * thuật toán xếp sai vào giữa tuần có thể đảo lộn việc của cả phòng, nên
 * phải có người nhìn qua trước.
 */

import { db } from './supabase'
import type { DeXuatLich, Nguoi, Viec, ViecDeXuat } from './database.types'
import {
  xepLich,
  type CanhBaoXep,
  type KetQuaXep,
  type NguoiLich,
  type ThamSoXep,
  type ViecCanXep,
} from './scheduler'
import type { Ngay } from './ngay'

/** Giờ mặc định khi việc không có gio_uoc và cũng không có định mức. */
const GIO_MAC_DINH = 2

export interface ThamSoLap {
  /** Ngày bắt đầu xếp, mặc định hôm nay. */
  batDau?: Ngay
  /** Chỉ xếp việc của những dự án này. Rỗng = mọi dự án xem được. */
  duAnIds?: string[]
  lamCuoiTuan?: boolean
}

export interface KetQuaLap extends KetQuaXep {
  /** Tra tên người và tên dự án cho phần hiển thị. */
  tenNguoi: Record<string, string>
  tenDuAn: Record<string, string>
}

/** Gom dữ liệu thật rồi chạy bộ xếp lịch. Chưa ghi gì vào DB. */
export async function lapLich(ts: ThamSoLap = {}): Promise<KetQuaLap> {
  const s = db()
  const batDau = ts.batDau ?? new Date().toISOString().slice(0, 10)

  const [rNguoi, rDuAn, rViec, rDinhMuc, rNghi, rThanhVien] = await Promise.all([
    s.from('nguoi').select('*').eq('dang_lam_viec', true),
    s.from('du_an').select('*').eq('dang_chay', true),
    // Chỉ xếp việc chưa xong. Việc đã xong hoặc huỷ không chiếm quỹ giờ nữa.
    s.from('viec').select('*').not('trang_thai', 'in', '(xong,huy)'),
    s.from('dinh_muc_viec').select('*'),
    s.from('ngay_nghi').select('*').gte('ngay', batDau),
    s.from('thanh_vien_du_an').select('*'),
  ])

  const loi = [rNguoi, rDuAn, rViec, rDinhMuc, rNghi, rThanhVien].find((r) => r.error)
  if (loi?.error) throw new Error(`Không đọc được dữ liệu để xếp lịch: ${loi.error.message}`)

  const dsNguoi = (rNguoi.data ?? []) as Nguoi[]
  const dsDuAn = rDuAn.data ?? []
  let dsViec = (rViec.data ?? []) as Viec[]
  const dinhMuc = new Map((rDinhMuc.data ?? []).map((d) => [d.id, Number(d.gio_uoc)]))
  const thanhVien = rThanhVien.data ?? []

  if (ts.duAnIds?.length) {
    const loc = new Set(ts.duAnIds)
    dsViec = dsViec.filter((v) => v.du_an_id && loc.has(v.du_an_id))
  }

  // Phụ thuộc: chỉ lấy của những việc đang xếp.
  const idViec = dsViec.map((v) => v.id)
  const phuThuoc = new Map<string, string[]>()
  if (idViec.length) {
    const rPt = await s.from('phu_thuoc_viec').select('*').in('viec_id', idViec)
    if (rPt.error) throw new Error(`Không đọc được phụ thuộc việc: ${rPt.error.message}`)
    for (const p of rPt.data ?? []) {
      const ds = phuThuoc.get(p.viec_id) ?? []
      ds.push(p.phu_thuoc_vao_id)
      phuThuoc.set(p.viec_id, ds)
    }
  }

  // Ngày nghỉ: nguoi_id null = nghỉ toàn công ty.
  const ngayNghiChung: Ngay[] = []
  const ngayNghiRieng: Record<string, Ngay[]> = {}
  for (const n of rNghi.data ?? []) {
    if (!n.nguoi_id) ngayNghiChung.push(n.ngay)
    else (ngayNghiRieng[n.nguoi_id] ??= []).push(n.ngay)
  }

  const ungVien: Record<string, string[]> = {}
  for (const tv of thanhVien) (ungVien[tv.du_an_id] ??= []).push(tv.nguoi_id)

  const mocHopDong: Record<string, Ngay> = {}
  for (const d of dsDuAn) if (d.ngay_ket_thuc) mocHopDong[d.id] = d.ngay_ket_thuc

  const nguoi: NguoiLich[] = dsNguoi
    // Người chỉ xem không nhận việc.
    .filter((n) => n.vai_tro !== 'chi_xem')
    .map((n) => ({ id: n.id, ho_ten: n.ho_ten, quy_gio_ngay: Number(n.quy_gio_ngay) }))

  const canXep: ViecCanXep[] = dsViec.map((v) => ({
    khoa: v.id,
    ten: v.ten,
    gio_uoc: gioCuaViec(v, dinhMuc),
    nguoi_lam_id: v.nguoi_lam_id,
    uu_tien: v.uu_tien,
    han_mong_muon: v.han,
    som_nhat: v.bat_dau,
    phu_thuoc: phuThuoc.get(v.id) ?? [],
    du_an_id: v.du_an_id,
  }))

  const thamSo: ThamSoXep = {
    batDau,
    nguoi,
    ngayNghiChung,
    ngayNghiRieng,
    lamCuoiTuan: ts.lamCuoiTuan ?? false,
    ungVien,
    mocHopDong,
  }

  const kq = xepLich(canXep, thamSo)
  return {
    ...kq,
    tenNguoi: Object.fromEntries(dsNguoi.map((n) => [n.id, n.ho_ten])),
    tenDuAn: Object.fromEntries(dsDuAn.map((d) => [d.id, d.ten])),
  }
}

/**
 * Giờ của một việc: lấy gio_uoc nếu có, không thì lấy định mức của loại
 * việc, không nữa thì 0 để bộ xếp lịch báo thiếu dữ liệu — KHÔNG đoán bừa
 * một con số, vì một con số bịa ra sẽ làm cả cái lịch sai mà không ai biết.
 */
function gioCuaViec(v: Viec, dinhMuc: Map<string, number>): number {
  if (v.gio_uoc != null && Number(v.gio_uoc) > 0) return Number(v.gio_uoc)
  if (v.dinh_muc_id) {
    const g = dinhMuc.get(v.dinh_muc_id)
    if (g && g > 0) return g
  }
  return 0
}

/** Dùng khi muốn một con số thay vì để việc bị loại. Không dùng mặc định. */
export const GIO_UOC_MAC_DINH = GIO_MAC_DINH

/* --------------------------------------------------------- đề xuất */

/** Dạng một việc trong trường viec_de_xuat của bảng de_xuat_lich. */
export type ViecTrongDeXuat = ViecDeXuat

/**
 * Ghi kết quả xếp thành một đề xuất chờ duyệt.
 * Chỉ đưa vào những việc THẬT SỰ đổi so với hiện tại — một đề xuất 60 dòng
 * mà 55 dòng y như cũ thì người duyệt sẽ bấm đại.
 */
export async function taoDeXuatTuLich(
  kq: KetQuaLap,
  nguoiYeuCauId: string,
  tomTat: string,
  hienTai: Viec[],
  phienId?: string | null,
): Promise<DeXuatLich> {
  const s = db()
  const cu = new Map(hienTai.map((v) => [v.id, v]))

  const doi: ViecTrongDeXuat[] = []
  for (const x of kq.viec) {
    if (x.treo) continue
    const g = cu.get(x.khoa)
    const khac =
      !g ||
      g.bat_dau !== x.bat_dau ||
      g.han !== x.han ||
      g.nguoi_lam_id !== x.nguoi_lam_id
    if (!khac) continue
    doi.push({
      viec_id: x.khoa,
      ten: x.ten,
      nguoi_lam_id: x.nguoi_lam_id,
      bat_dau: x.bat_dau,
      han: x.han,
      gio_uoc: x.gio_uoc,
      du_an_id: x.du_an_id,
      lat: x.lat,
      cu: g
        ? { bat_dau: g.bat_dau, han: g.han, nguoi_lam_id: g.nguoi_lam_id }
        : undefined,
    })
  }

  const { data, error } = await s
    .from('de_xuat_lich')
    .insert({
      phien_id: phienId ?? null,
      nguoi_yeu_cau_id: nguoiYeuCauId,
      tom_tat: tomTat,
      viec_de_xuat: doi,
      canh_bao: kq.canhBao,
    })
    .select()
    .single()
  if (error) throw new Error(error.message)
  return data as DeXuatLich
}

/** Gộp cảnh báo theo loại để hiện cho gọn. */
export function gomCanhBao(ds: CanhBaoXep[]): { loai: string; so: number; vi_du: string }[] {
  const m = new Map<string, CanhBaoXep[]>()
  for (const c of ds) {
    const nhom = m.get(c.loai)
    if (nhom) nhom.push(c)
    else m.set(c.loai, [c])
  }
  return [...m.entries()].map(([loai, ds]) => ({
    loai,
    so: ds.length,
    vi_du: ds[0].thong_diep,
  }))
}

export const NHAN_CANH_BAO: Record<string, string> = {
  vong_phu_thuoc: 'Phụ thuộc vòng tròn',
  thieu_nguoi: 'Chưa có người nhận',
  tre_han: 'Trễ hạn',
  qua_tai: 'Quá tải',
  vuot_moc: 'Vượt mốc hợp đồng',
  khong_xep_duoc: 'Không xếp được',
  du_lieu_sai: 'Thiếu dữ liệu',
}
