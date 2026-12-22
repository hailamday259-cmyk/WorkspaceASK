import { db } from './supabase'
import type {
  DeXuatLich, DinhMucViec, DuAn, Kpi, KpiThucTe,
  Nguoi, ThanhVienDuAn, TrangThaiViec, Viec, ViecDeXuat, YeuCauHoTro, LatViec, NgayNghi } from './database.types'

/* ----------------------------------------------------------- đọc */

export async function layNguoi(): Promise<Nguoi[]> {
  const { data, error } = await db().from('nguoi').select('*').order('ho_ten')
  if (error) throw error
  return (data ?? []) as Nguoi[]
}

export async function layDuAn(): Promise<DuAn[]> {
  const { data, error } = await db()
    .from('du_an').select('*').order('ten')
  if (error) throw error
  return (data ?? []) as DuAn[]
}

export async function layThanhVien(duAnId: string): Promise<ThanhVienDuAn[]> {
  const { data, error } = await db()
    .from('thanh_vien_du_an').select('*').eq('du_an_id', duAnId)
  if (error) throw error
  return (data ?? []) as ThanhVienDuAn[]
}

export interface LocViec {
  duAnId?: string
  nguoiLamId?: string
  trangThai?: TrangThaiViec[]
  tuNgay?: string
  denNgay?: string
}

export async function layViec(loc: LocViec = {}): Promise<Viec[]> {
  let q = db().from('viec').select('*')
  if (loc.duAnId) q = q.eq('du_an_id', loc.duAnId)
  if (loc.nguoiLamId) q = q.eq('nguoi_lam_id', loc.nguoiLamId)
  if (loc.trangThai?.length) q = q.in('trang_thai', loc.trangThai)
  if (loc.tuNgay) q = q.gte('han', loc.tuNgay)
  if (loc.denNgay) q = q.lte('han', loc.denNgay)
  const { data, error } = await q.order('han', { ascending: true, nullsFirst: false })
  if (error) throw error
  return (data ?? []) as Viec[]
}

export async function layDinhMuc(): Promise<DinhMucViec[]> {
  const { data, error } = await db().from('dinh_muc_viec').select('*').order('ten')
  if (error) throw error
  return (data ?? []) as DinhMucViec[]
}

export async function layKpi(duAnId?: string): Promise<Kpi[]> {
  let q = db().from('kpi').select('*')
  if (duAnId) q = q.eq('du_an_id', duAnId)
  const { data, error } = await q
  if (error) throw error
  return (data ?? []) as Kpi[]
}

export async function layKpiThucTe(kpiIds: string[]): Promise<KpiThucTe[]> {
  if (!kpiIds.length) return []
  const { data, error } = await db()
    .from('kpi_thuc_te').select('*').in('kpi_id', kpiIds).order('ky')
  if (error) throw error
  return (data ?? []) as KpiThucTe[]
}

/* ----------------------------------------------------------- ghi */

export type ViecMoi = Pick<Viec, 'ten'> &
  Partial<Pick<Viec, 'mo_ta' | 'du_an_id' | 'nguoi_lam_id' | 'gio_uoc' |
    'bat_dau' | 'han' | 'uu_tien' | 'dinh_muc_id' | 'trang_thai'>>

export async function taoViec(v: ViecMoi): Promise<Viec> {
  const { data, error } = await db().from('viec').insert(v).select().single()
  if (error) throw error
  return data as Viec
}

export async function suaViec(id: string, thayDoi: Partial<Viec>): Promise<Viec> {
  const { data, error } = await db()
    .from('viec').update(thayDoi).eq('id', id).select().single()
  if (error) throw error
  return data as Viec
}

export async function datTrangThai(id: string, trang_thai: TrangThaiViec) {
  return suaViec(id, { trang_thai })
}

/* ------------------------------------------------------ nhờ hỗ trợ */

export async function nhoHoTro(
  viecId: string, nguoiNhoId: string, nguoiDuocNhoId: string, loiNhan?: string,
): Promise<YeuCauHoTro> {
  const { data, error } = await db().from('yeu_cau_ho_tro')
    .insert({
      viec_id: viecId,
      nguoi_nho_id: nguoiNhoId,
      nguoi_duoc_nho_id: nguoiDuocNhoId,
      loi_nhan: loiNhan ?? null,
    })
    .select().single()
  if (error) throw error
  return data as YeuCauHoTro
}

export async function traLoiHoTro(id: string, dongY: boolean): Promise<YeuCauHoTro> {
  const { data, error } = await db().from('yeu_cau_ho_tro')
    .update({ trang_thai: dongY ? 'da_nhan' : 'tu_choi', tra_loi_luc: new Date().toISOString() })
    .eq('id', id).select().single()
  if (error) throw error
  return data as YeuCauHoTro
}

export async function layHoTroChoToi(nguoiId: string): Promise<YeuCauHoTro[]> {
  const { data, error } = await db().from('yeu_cau_ho_tro')
    .select('*').eq('nguoi_duoc_nho_id', nguoiId).eq('trang_thai', 'cho_nhan')
  if (error) throw error
  return (data ?? []) as YeuCauHoTro[]
}

/* -------------------------------------------------- đề xuất của agent */

export async function layDeXuatChoDuyet(): Promise<DeXuatLich[]> {
  const { data, error } = await db().from('de_xuat_lich')
    .select('*').eq('trang_thai', 'cho_duyet').order('tao_luc', { ascending: false })
  if (error) throw error
  return (data ?? []) as DeXuatLich[]
}

/**
 * Duyệt một đề xuất: đổi trạng thái rồi ghi các việc vào bảng viec.
 *
 * Nếu người gọi không có quyền duyệt, bước đổi trạng thái trả về 0 dòng vì
 * RLS lọc mất — hàm dừng tại đó và KHÔNG tạo việc nào. Đây là lý do phải
 * duyệt trước, tạo việc sau, chứ không làm ngược lại.
 */
export async function duyetDeXuat(id: string, nguoiDuyetId: string): Promise<Viec[]> {
  const { data: dx, error: e1 } = await db().from('de_xuat_lich')
    .update({
      trang_thai: 'da_duyet',
      nguoi_duyet_id: nguoiDuyetId,
      duyet_luc: new Date().toISOString(),
    })
    .eq('id', id).eq('trang_thai', 'cho_duyet')
    .select().maybeSingle()
  if (e1) throw e1
  if (!dx) throw new Error('Không duyệt được: đề xuất đã xử lý rồi, hoặc bạn không có quyền duyệt.')

  const dsViec = ((dx as DeXuatLich).viec_de_xuat ?? []) as ViecDeXuat[]
  if (!dsViec.length) return []

  // Đề xuất xếp lại việc ĐÃ CÓ, nên ở đây là cập nhật từng hàng theo
  // viec_id, không phải insert. Insert sẽ nhân đôi toàn bộ việc mỗi lần duyệt.
  const xong: Viec[] = []
  const hong: string[] = []
  for (const v of dsViec) {
    const { data, error } = await db().from('viec')
      .update({
        nguoi_lam_id: v.nguoi_lam_id,
        bat_dau: v.bat_dau,
        han: v.han,
        gio_uoc: v.gio_uoc,
        tu_agent: true,
      })
      .eq('id', v.viec_id)
      .select().maybeSingle()
    if (error) { hong.push(`${v.ten}: ${error.message}`); continue }
    if (!data) {
      hong.push(`${v.ten}: không cập nhật được (việc đã xoá, hoặc bạn không có quyền sửa việc này)`)
      continue
    }
    xong.push(data as Viec)

    // Ghi lát cắt theo ngày. Bảng viec chỉ giữ ngày đầu và ngày cuối, nên nếu
    // không lưu các lát này thì không ai dựng lại được giờ mỗi ngày — Gantt sẽ
    // vẽ được thanh nhưng không vẽ được tải.
    if (v.lat?.length && v.nguoi_lam_id) {
      // Xoá lát cũ trước: việc được xếp lại thì các lát cũ không còn đúng nữa.
      const { error: eX } = await db().from('lat_viec').delete().eq('viec_id', v.viec_id)
      if (eX) { hong.push(`${v.ten}: không xoá được lát cũ — ${eX.message}`); continue }
      const { error: eL } = await db().from('lat_viec').insert(
        v.lat.map((l) => ({
          viec_id: v.viec_id,
          ngay: l.ngay,
          nguoi_id: v.nguoi_lam_id!,
          gio: l.gio,
        })),
      )
      if (eL) hong.push(`${v.ten}: không ghi được giờ theo ngày — ${eL.message}`)
    }
  }

  if (hong.length) {
    throw new Error(
      `Đã duyệt và cập nhật ${xong.length}/${dsViec.length} việc. ` +
      `Không cập nhật được:\n- ${hong.join('\n- ')}`,
    )
  }
  return xong
}

export async function tuChoiDeXuat(id: string, nguoiDuyetId: string, lyDo: string) {
  const { error } = await db().from('de_xuat_lich')
    .update({
      trang_thai: 'tu_choi',
      nguoi_duyet_id: nguoiDuyetId,
      duyet_luc: new Date().toISOString(),
      ly_do_tu_choi: lyDo,
    })
    .eq('id', id).eq('trang_thai', 'cho_duyet')
  if (error) throw error
}

/* ----------------------------------------------------------- Gantt */

/** Lát cắt trong một khoảng ngày. RLS lọc theo quyền xem việc. */
export async function layLat(tu: string, den: string): Promise<LatViec[]> {
  const { data, error } = await db().from('lat_viec')
    .select('*').gte('ngay', tu).lte('ngay', den).order('ngay')
  if (error) throw error
  return (data ?? []) as LatViec[]
}

export async function layNgayNghi(tu: string, den: string): Promise<NgayNghi[]> {
  const { data, error } = await db().from('ngay_nghi')
    .select('*').gte('ngay', tu).lte('ngay', den)
  if (error) throw error
  return (data ?? []) as NgayNghi[]
}
