import { db } from './supabase'
import { doLoiHam } from './loiHam'
import type { ViecThongKe } from './thongKePhong'
import { dungLoiNhac } from './loiNhac'
import type {
  Agent,
  KhachHang,
  TrangThaiKhach,
  AgentDuAn,
  BaiHoc,
  LoaiDuAn,
  HoSoDuAn,
  MucHoSo,
  TrangThaiHoSo,
  CaiDat,
  ChuanSkill,
  DanhGiaKaizen,
  DeXuatLich,
  DinhMucViec,
  DuAn,
  KetQuaModel,
  Kpi,
  KpiThucTe,
  LanQuet,
  LatViec,
  NgayNghi,
  Nguoi,
  PhienChat,
  ThanhVienDuAn,
  TrangThaiViec,
  Viec,
  ViecDeXuat,
  YeuCauHoTro,
} from './database.types'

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

  // Hai chiều, nhìn viec_id mà quyết:
  //   có id  → việc ĐÃ CÓ, xếp lại  → UPDATE
  //   null   → việc MỚI do lượt soạn tự động đề xuất → INSERT
  // Đoán sai chiều thì hoặc nhân đôi toàn bộ việc mỗi lần duyệt, hoặc sửa
  // nhầm vào việc của người khác.
  const xong: Viec[] = []
  const hong: string[] = []
  for (const v of dsViec) {
    let data: unknown = null
    let error: { message: string } | null = null

    if (v.viec_id) {
      const r = await db().from('viec')
        .update({
          nguoi_lam_id: v.nguoi_lam_id,
          bat_dau: v.bat_dau,
          han: v.han,
          gio_uoc: v.gio_uoc,
          tu_agent: true,
        })
        .eq('id', v.viec_id)
        .select().maybeSingle()
      data = r.data; error = r.error
      if (!error && !data) {
        hong.push(`${v.ten}: không cập nhật được (việc đã xoá, hoặc bạn không có quyền sửa việc này)`)
        continue
      }
    } else {
      // Việc mới PHẢI có dự án: RLS của bảng viec đòi quan_ly_du_an(du_an_id),
      // mà hàm đó trả false với NULL. Một dòng thiếu dự án lọt vào lô là cả
      // lô hỏng, nên chặn ngay tại đây và nói rõ dòng nào.
      if (!v.du_an_id) {
        hong.push(`${v.ten}: việc mới nhưng chưa gắn dự án, không ghi được`)
        continue
      }
      const r = await db().from('viec')
        .insert({
          ten: v.ten,
          du_an_id: v.du_an_id,
          nguoi_lam_id: v.nguoi_lam_id,
          bat_dau: v.bat_dau,
          han: v.han,
          gio_uoc: v.gio_uoc,
          chuan_ma: v.chuan_ma ?? null,
          tu_agent: true,
        })
        .select().maybeSingle()
      data = r.data; error = r.error
      if (!error && !data) {
        hong.push(`${v.ten}: không tạo được việc mới (bạn không có quyền ghi vào dự án này)`)
        continue
      }
    }

    if (error) { hong.push(`${v.ten}: ${error.message}`); continue }
    xong.push(data as Viec)

    // Ghi lát cắt theo ngày. Bảng viec chỉ giữ ngày đầu và ngày cuối, nên nếu
    // không lưu các lát này thì không ai dựng lại được giờ mỗi ngày — Gantt sẽ
    // vẽ được thanh nhưng không vẽ được tải.
    if (v.lat?.length && v.nguoi_lam_id) {
      // Việc mới thì id chỉ có SAU khi insert, nên lấy từ hàng vừa ghi chứ
      // không lấy từ v.viec_id (null).
      const idViec = (data as Viec).id
      // Xoá lát cũ trước: việc được xếp lại thì các lát cũ không còn đúng nữa.
      const { error: eX } = await db().from('lat_viec').delete().eq('viec_id', idViec)
      if (eX) { hong.push(`${v.ten}: không xoá được lát cũ — ${eX.message}`); continue }
      const { error: eL } = await db().from('lat_viec').insert(
        v.lat.map((l) => ({
          viec_id: idViec,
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

/* ----------------------------------------------------------- Kaizen */

export async function layChuan(): Promise<ChuanSkill[]> {
  const { data, error } = await db().from('chuan_skill').select('*').order('ten')
  if (error) throw error
  return (data ?? []) as ChuanSkill[]
}

export async function layBaiHoc(): Promise<BaiHoc[]> {
  const { data, error } = await db().from('bai_hoc')
    .select('*').order('so_lan_gap', { ascending: false })
  if (error) throw error
  return (data ?? []) as BaiHoc[]
}

export async function layLanQuet(gioiHan = 20): Promise<LanQuet[]> {
  const { data, error } = await db().from('lan_quet')
    .select('*').order('bat_dau_luc', { ascending: false }).limit(gioiHan)
  if (error) throw error
  return (data ?? []) as LanQuet[]
}

export async function layCaiDat(): Promise<CaiDat | null> {
  const { data, error } = await db().from('cai_dat').select('*').limit(1).maybeSingle()
  if (error) throw error
  return (data ?? null) as CaiDat | null
}

/** Chỉ quản trị đổi được — RLS chặn, đây chỉ là đường gọi. */
export async function datCaiDat(id: string, va: Partial<CaiDat>): Promise<CaiDat> {
  const { data, error } = await db().from('cai_dat')
    .update({ ...va, sua_luc: new Date().toISOString() })
    .eq('id', id).select().single()
  if (error) throw error
  return data as CaiDat
}

export async function datTrangThaiBaiHoc(
  id: string,
  trang_thai: BaiHoc['trang_thai'],
  nguoiId: string,
): Promise<BaiHoc> {
  const { data, error } = await db().from('bai_hoc')
    .update({
      trang_thai,
      nguoi_duyet_id: nguoiId,
      duyet_luc: new Date().toISOString(),
    })
    .eq('id', id).select().single()
  if (error) throw error
  return data as BaiHoc
}

/**
 * Khối chữ dán vào prompt của BẤT KỲ model nào, dựng từ các bài học đang dùng.
 *
 * Đây chính là chỗ "model học được" trong thực tế. Không có trọng số nào đổi;
 * cái đổi là mỗi lần gọi model, nó nhận thêm danh sách luật đã rút ra từ
 * chính những lần làm sai trước. Vì nó chỉ là chữ, nên nó có hiệu lực ngay,
 * bỏ được bất cứ lúc nào, và dùng được cho cả OpenAI lẫn Claude.
 */
export async function layLoiNhacChuan(chuanMa: string): Promise<string> {
  const { data, error } = await db().from('bai_hoc')
    .select('noi_dung, vi_du_sai, vi_du_dung')
    .eq('chuan_ma', chuanMa).eq('trang_thai', 'dang_dung')
    .order('so_lan_gap', { ascending: false })
  if (error) throw error
  return dungLoiNhac((data ?? []) as Pick<BaiHoc, 'noi_dung' | 'vi_du_sai' | 'vi_du_dung'>[])
}

/** Nộp một sản phẩm vào hàng chờ soi. Model nào làm ra cũng nộp được. */
export async function nopKetQua(x: {
  chuan_ma: string
  ben: string
  mo_hinh?: string | null
  dau_vao?: string | null
  dau_ra: string
  viec_id?: string | null
  nguoi_tao_id: string
}): Promise<KetQuaModel> {
  const { data, error } = await db().from('ket_qua_model').insert({
    chuan_ma: x.chuan_ma,
    ben: x.ben,
    mo_hinh: x.mo_hinh ?? null,
    dau_vao: x.dau_vao ?? null,
    dau_ra: x.dau_ra,
    viec_id: x.viec_id ?? null,
    nguoi_tao_id: x.nguoi_tao_id,
  }).select().single()
  if (error) throw error
  return data as KetQuaModel
}

/** Quản trị bấm quét tay. Lịch tự động gọi thẳng Edge Function, không qua đây. */
export async function quetNgay(): Promise<Record<string, unknown>> {
  const { data, error } = await db().functions.invoke('kaizen', { body: {} })
  if (error) throw error
  return (data ?? {}) as Record<string, unknown>
}

/** Gắn việc vào một bước chuẩn, hoặc gỡ ra khi truyền null. */
export async function datChuanChoViec(viecId: string, chuanMa: string | null) {
  const { error } = await db().from('viec')
    .update({ chuan_ma: chuanMa, sua_luc: new Date().toISOString() })
    .eq('id', viecId)
  if (error) throw error
}

export async function layChuanTheoMa(ma: string): Promise<ChuanSkill | null> {
  const { data, error } = await db().from('chuan_skill')
    .select('*').eq('ma', ma).maybeSingle()
  if (error) throw error
  return (data ?? null) as ChuanSkill | null
}

export async function layBaiHocDangDung(chuanMa: string): Promise<BaiHoc[]> {
  const { data, error } = await db().from('bai_hoc')
    .select('*').eq('chuan_ma', chuanMa).eq('trang_thai', 'dang_dung')
    .order('so_lan_gap', { ascending: false })
  if (error) throw error
  return (data ?? []) as BaiHoc[]
}

export interface KetQuaCoDiem extends KetQuaModel {
  danh_gia_kaizen: Pick<DanhGiaKaizen, 'diem' | 'dat' | 'loi' | 'tao_luc'>[]
}

/** Các bài đã nộp cho một việc, kèm điểm chấm nếu Kaizen đã soi. */
export async function layKetQuaTheoViec(viecId: string): Promise<KetQuaCoDiem[]> {
  const { data, error } = await db().from('ket_qua_model')
    .select('*, danh_gia_kaizen(diem, dat, loi, tao_luc)')
    .eq('viec_id', viecId)
    .order('tao_luc', { ascending: false })
  if (error) throw error
  return (data ?? []) as KetQuaCoDiem[]
}

/** Một bước model đã chạy. Giống hình dạng ghi trong ket_qua_model.tien_trinh. */
export interface BuocChay {
  cong_cu: string
  tham_so: Record<string, unknown>
  tom_tat: string
  hong: boolean
  giay: number
}

export interface KetQuaChayViec {
  ket_qua_id: string | null
  ben: string
  mo_hinh: string
  so_lan_tai: number
  ton: { vao: number; ra: number }
  dai: number
  /** Từng lần model gọi công cụ. Rỗng nghĩa là model trả lời mà không tra gì. */
  tien_trinh?: BuocChay[]
  /** Sản phẩm model nộp, trả thẳng về để chat hiện ngay. */
  san_pham?: string
}

/** Giao việc cho model tự chạy. Tốn token thật, nên chỉ gọi khi người dùng bấm. */
export async function giaoChoAI(
  viecId: string, tenMien: string, dauVao?: string,
): Promise<KetQuaChayViec> {
  const { data, error } = await db().functions.invoke('lam-viec', {
    body: { viec_id: viecId, ten_mien: tenMien, dau_vao: dauVao || undefined },
  })
  if (error) throw new Error(await doLoiHam(error))
  if ((data as { loi?: string })?.loi) throw new Error((data as { loi: string }).loi)
  return data as KetQuaChayViec
}


/* ------------------------------------------------- Phiên chat và nhật ký */

export async function layPhienChat(gioiHan = 30): Promise<PhienChat[]> {
  const { data, error } = await db()
    .from('phien_chat').select('*').order('sua_luc', { ascending: false }).limit(gioiHan)
  if (error) throw error
  return data ?? []
}

export interface PhienCoDem extends PhienChat {
  tin_nhan: { count: number }[]
}

/** Phiên chat kèm số tin nhắn, để màn Phòng làm việc khỏi gọi n+1 lần. */
export async function layPhienKemDem(gioiHan = 30): Promise<PhienCoDem[]> {
  const { data, error } = await db()
    .from('phien_chat').select('*, tin_nhan(count)')
    .order('sua_luc', { ascending: false }).limit(gioiHan)
  if (error) throw error
  return (data ?? []) as PhienCoDem[]
}

/* ------------------------------------- Người dùng, phân quyền, thiết bị

   Phân quyền nằm ở cột nguoi.vai_tro, và RLS đọc nó qua auth_vai_tro().
   Chỉ quản trị đổi được (chính sách nguoi_ghi_quan_tri); chính sách
   nguoi_tu_sua cho người ta sửa hồ sơ của mình nhưng CHẶN tự nâng vai trò
   và tự nới quỹ giờ — đã dựng lại trên Postgres thật.                     */

// ---------------------------------------------------------------- phòng ban
//
// Phòng ban KHÔNG phân quyền. Ai đọc ghi được gì vẫn do vai_tro và RLS quyết
// định. Phòng chỉ trả lời "việc này thuộc mảng nào", để xếp dashboard và để
// biết giao cho agent nào — xem đầu migration 0017.

export interface PhongBan {
  ma: string
  ten: string
  mau: string
  mo_ta: string | null
  thu_tu: number
  dang_dung: boolean
  truong_phong_id?: string | null
}

/** Trưởng phòng, cho lệnh @ trong ô chat và cho biết việc kẹt thì báo ai. */
export interface TruongPhong {
  nguoi_id: string
  ho_ten: string
  phong_ma: string
  phong_ten: string
}

/**
 * Danh sách trưởng phòng các phòng đang dùng.
 *
 * Đọc từ phong_ban chứ không quét bảng nguoi: mọi người đăng nhập đều đọc
 * được cả bảng nguoi (chính sách nguoi_doc là auth.uid() IS NOT NULL), nên
 * quét nó là lôi về cả danh bạ công ty để lấy vài cái tên.
 *
 * Phòng chưa gán trưởng thì không có trong danh sách — thà thiếu còn hơn
 * hiện một dòng rỗng mà người dùng tưởng là bấm được.
 */
export async function layTruongPhong(): Promise<TruongPhong[]> {
  const { data, error } = await db().from('phong_ban')
    .select('ma,ten,thu_tu,dang_dung,truong_phong_id,nguoi:truong_phong_id(id,ho_ten)')
    .not('truong_phong_id', 'is', null)
    .eq('dang_dung', true)
    .order('thu_tu')
  if (error) throw error
  type Dong = { ma: string; ten: string; nguoi: { id: string; ho_ten: string } | null }
  return ((data ?? []) as unknown as Dong[])
    .filter((d) => d.nguoi)
    .map((d) => ({
      nguoi_id: d.nguoi!.id, ho_ten: d.nguoi!.ho_ten,
      phong_ma: d.ma, phong_ten: d.ten,
    }))
}

/** Gán hoặc gỡ trưởng phòng. Chỉ quản trị ghi được phong_ban (RLS 0017). */
export async function datTruongPhong(ma: string, nguoiId: string | null): Promise<void> {
  const { data, error } = await db().from('phong_ban')
    .update({ truong_phong_id: nguoiId }).eq('ma', ma).select('ma')
  if (error) throw error
  // RLS chặn UPDATE thì KHÔNG báo lỗi, chỉ 0 dòng. Phải đếm.
  if (!data?.length) throw new Error('Không đổi được trưởng phòng — chỉ quản trị mới làm được.')
}

export async function layPhongBan(): Promise<PhongBan[]> {
  const { data, error } = await db().from('phong_ban')
    .select('ma,ten,mau,mo_ta,thu_tu,dang_dung,truong_phong_id').order('thu_tu')
  if (error) throw error
  return (data ?? []) as PhongBan[]
}

export async function themPhongBan(p: Omit<PhongBan, 'dang_dung'>): Promise<void> {
  const { data, error } = await db().from('phong_ban').insert(p).select('ma')
  if (error) throw error
  // RLS chặn insert thì PostgREST trả 201 với THÂN RỖNG, không có lỗi nào.
  if (!data?.length) throw new Error('Không thêm được phòng — chỉ quản trị mới thêm được.')
}

export async function suaPhongBan(ma: string, thay: Partial<PhongBan>): Promise<void> {
  const { data, error } = await db().from('phong_ban').update(thay).eq('ma', ma).select('ma')
  if (error) throw error
  // RLS chặn update thì KHÔNG báo lỗi, chỉ là 0 dòng. Phải đếm.
  if (!data?.length) throw new Error('Không sửa được phòng — chỉ quản trị mới sửa được.')
}

export async function xoaPhongBan(ma: string): Promise<void> {
  const { data, error } = await db().from('phong_ban').delete().eq('ma', ma).select('ma')
  if (error) throw error
  if (!data?.length) throw new Error('Không xoá được phòng — chỉ quản trị mới xoá được.')
}

/** Đếm agent của từng phòng, để màn quản lý biết phòng nào còn rỗng. */
export async function demAgentTheoPhong(): Promise<Record<string, number>> {
  const { data, error } = await db().from('agent')
    .select('ma,phong_ban_ma').eq('dang_dung', true)
  if (error) throw error
  const d: Record<string, number> = {}
  for (const a of (data ?? []) as { phong_ban_ma: string | null }[]) {
    if (a.phong_ban_ma) d[a.phong_ban_ma] = (d[a.phong_ban_ma] ?? 0) + 1
  }
  return d
}

/** Chuyển một agent sang phòng khác. null = gỡ khỏi mọi phòng. */
export async function doiPhongChoAgent(agentMa: string, phongMa: string | null): Promise<void> {
  const { data, error } = await db().from('agent')
    .update({ phong_ban_ma: phongMa }).eq('ma', agentMa).select('ma')
  if (error) throw error
  if (!data?.length) throw new Error('Không đổi được phòng của agent — cần quyền quản trị.')
}

/** Việc của một phòng, đủ cột cho dashboard tính. Không kéo mô tả dài. */
export async function layViecPhong(phongMa: string): Promise<ViecThongKe[]> {
  const { data, error } = await db().from('viec')
    .select('id,ten,trang_thai,gio_uoc,han,xong_luc,tu_agent,chuan_ma,phong_ban_ma')
    .eq('phong_ban_ma', phongMa)
  if (error) throw error
  return (data ?? []) as unknown as ViecThongKe[]
}

/** Bản đồ bước chuẩn → agent, để dashboard gom giờ theo agent mà không phải
 *  nối bảng trong từng truy vấn. */
export async function banDoChuanAgent(): Promise<Record<string, string>> {
  const { data, error } = await db().from('chuan_skill').select('ma,agent_ma')
  if (error) throw error
  const d: Record<string, string> = {}
  for (const c of (data ?? []) as { ma: string; agent_ma: string | null }[]) {
    if (c.agent_ma) d[c.ma] = c.agent_ma
  }
  return d
}

// ---------------------------------------------------------------- hàng đợi

export interface DongHangDoi {
  id: string
  viec_id: string
  agent_ma: string
  phong_ban_ma: string | null
  trang_thai: 'cho' | 'can_duyet' | 'dang_chay' | 'xong' | 'hong'
  lan_thu: number
  loi: string | null
  tao_luc: string
  viec: { ten: string; chuan_ma: string | null } | null
}

export async function layHangDoi(): Promise<DongHangDoi[]> {
  const { data, error } = await db().from('hang_doi_agent')
    .select('id,viec_id,agent_ma,phong_ban_ma,trang_thai,lan_thu,loi,tao_luc,'
      + 'viec:viec_id(ten,chuan_ma)')
    .order('tao_luc', { ascending: false }).limit(200)
  if (error) throw error
  return (data ?? []) as unknown as DongHangDoi[]
}

/**
 * Duyệt cho chạy: đổi 'can_duyet' hoặc 'hong' sang 'cho'.
 *
 * Đặt lại lan_thu về 0 khi duyệt lại việc hỏng — nếu không, việc đã thử 3 lần
 * sẽ bị hàng đợi bỏ qua ngay lập tức và người duyệt tưởng là đã cho chạy.
 */
export async function duyetChoChay(ids: string[]): Promise<number> {
  if (ids.length === 0) return 0
  const { data, error } = await db().from('hang_doi_agent')
    .update({ trang_thai: 'cho', lan_thu: 0, loi: null })
    .in('id', ids).select('id')
  if (error) throw error
  return (data ?? []).length
}

/** Bỏ khỏi hàng đợi. Việc vẫn còn, chỉ là không tự chạy nữa. */
export async function boKhoiHangDoi(ids: string[]): Promise<number> {
  if (ids.length === 0) return 0
  const { data, error } = await db().from('hang_doi_agent')
    .delete().in('id', ids).select('id')
  if (error) throw error
  return (data ?? []).length
}

/** Gọi hàm xep-viec một lượt bằng tay. */
export async function chayHangDoi(chiXep = false): Promise<{
  da_xep: number; da_chay: number; hong?: number; loi?: string; dung_vi?: string
}> {
  const { data, error } = await db().functions.invoke('xep-viec', {
    body: { chi_xep: chiXep },
  })
  if (error) throw new Error(await doLoiHam(error))
  return data as { da_xep: number; da_chay: number }
}

/** Bước chuẩn kèm cờ tự chạy, cho màn bật tắt cửa an toàn. */
export async function layChuanTuChay(): Promise<
  { ma: string; ten: string; agent_ma: string | null; tu_chay_duoc: boolean }[]
> {
  const { data, error } = await db().from('chuan_skill')
    .select('ma,ten,agent_ma,tu_chay_duoc').eq('dang_dung', true).order('ma')
  if (error) throw error
  return (data ?? []) as { ma: string; ten: string; agent_ma: string | null; tu_chay_duoc: boolean }[]
}

/** Bật tắt cờ tự chạy. Chỉ quản trị — trigger chot_co_tu_chay() chặn phần còn lại. */
export async function datTuChay(ma: string, bat: boolean): Promise<void> {
  const { data, error } = await db().from('chuan_skill')
    .update({ tu_chay_duoc: bat }).eq('ma', ma).select('ma')
  if (error) throw error
  if (!data?.length) throw new Error('Không đổi được cờ tự chạy — chỉ quản trị mới bật tắt được.')
}

// ------------------------------------------------------------------ kho tệp

export const KHO = 'kho-tep'

export interface Tep {
  id: string
  ten: string
  duong_dan: string
  phong_ban_ma: string
  du_an_id: string | null
  viec_id: string | null
  co_chu: number
  loai: string | null
  chu: string | null
  doc_duoc: boolean
  nguoi_tai_id: string | null
  tao_luc: string
}

export async function layTep(phongMa?: string): Promise<Tep[]> {
  // Không lọc theo phòng ở đây khi phongMa trống: RLS đã lọc rồi, và lọc hai
  // lần thì màn của quản trị (thấy mọi phòng) sẽ trống trơn.
  let q = db().from('tep')
    .select('id,ten,duong_dan,phong_ban_ma,du_an_id,viec_id,co_chu,loai,chu,'
      + 'doc_duoc,nguoi_tai_id,tao_luc')
    .order('tao_luc', { ascending: false }).limit(500)
  if (phongMa) q = q.eq('phong_ban_ma', phongMa)
  const { data, error } = await q
  if (error) throw error
  return (data ?? []) as unknown as Tep[]
}

/** Tệp gắn vào một việc — agent đọc chúng khi chạy việc đó. */
export async function layTepCuaViec(viecId: string): Promise<Tep[]> {
  const { data, error } = await db().from('tep')
    .select('id,ten,duong_dan,phong_ban_ma,du_an_id,viec_id,co_chu,loai,chu,'
      + 'doc_duoc,nguoi_tai_id,tao_luc')
    .eq('viec_id', viecId).order('tao_luc')
  if (error) throw error
  return (data ?? []) as unknown as Tep[]
}

/**
 * Tải tệp lên kho rồi ghi một dòng trong bảng tep.
 *
 * Thứ tự cố ý: KHO TRƯỚC, BẢNG SAU. Nếu ghi bảng trước mà tải kho hỏng thì
 * màn hình liệt kê một tệp không tồn tại, bấm tải về là lỗi. Ngược lại, kho
 * có tệp mà bảng chưa có thì chỉ là một tệp mồ côi không ai thấy — dọn được,
 * và không lừa ai cả.
 *
 * nguoi_tai_id KHÔNG truyền từ đây: cột đó mặc định auth.uid() dưới CSDL, và
 * chính sách RLS chặn việc khai man thành người khác.
 */
export async function taiTepLen(
  tep: File, phongMa: string,
  kem?: { du_an_id?: string | null; viec_id?: string | null; chu?: string | null },
): Promise<Tep> {
  // Đường dẫn LUÔN bắt đầu bằng mã phòng — chính sách RLS trên kho đọc đoạn
  // đầu này để biết tệp của phòng nào.
  const sach = tep.name.replace(/[^\w.\-]+/g, '_').slice(0, 80)
  const duongDan = `${phongMa}/${crypto.randomUUID()}-${sach}`

  const { error: loiKho } = await db().storage.from(KHO)
    .upload(duongDan, tep, { upsert: false })
  if (loiKho) {
    throw new Error(
      'Không tải được tệp lên kho: ' + loiKho.message
      + '. Nếu báo không đủ quyền thì tài khoản của bạn chưa được xếp vào '
      + 'phòng ban nào — nhờ quản trị xếp phòng trong màn Người dùng.')
  }

  const { data, error } = await db().from('tep').insert({
    ten: tep.name, duong_dan: duongDan, phong_ban_ma: phongMa,
    co_chu: tep.size, loai: tep.type || null,
    du_an_id: kem?.du_an_id ?? null, viec_id: kem?.viec_id ?? null,
    chu: kem?.chu ?? null, doc_duoc: !!kem?.chu,
  }).select()
  if (error) throw error
  if (!data?.length) {
    // RLS chặn insert thì PostgREST trả 201 với thân RỖNG, không báo lỗi.
    // Dọn tệp vừa tải lên, đừng để lại rác.
    await db().storage.from(KHO).remove([duongDan])
    throw new Error('Cơ sở dữ liệu từ chối ghi tệp — bạn không có quyền tải '
      + 'lên cho phòng này.')
  }
  return data[0] as unknown as Tep
}

/** Link tải về có hạn giờ. Kho để riêng tư nên không có link vĩnh viễn. */
export async function linkTaiTep(duongDan: string): Promise<string> {
  const { data, error } = await db().storage.from(KHO)
    .createSignedUrl(duongDan, 300)
  if (error) throw error
  return data.signedUrl
}

export async function xoaTep(t: Tep): Promise<void> {
  // BẢNG TRƯỚC, KHO SAU — ngược với lúc tải lên, cùng một lý do: nếu xoá kho
  // trước mà xoá bảng hỏng thì màn hình còn tên tệp đã mất.
  const { data, error } = await db().from('tep').delete().eq('id', t.id).select('id')
  if (error) throw error
  if (!data?.length) throw new Error('Không xoá được — chỉ người tải lên, '
    + 'quản lý phòng hoặc quản trị mới xoá được tệp này.')
  await db().storage.from(KHO).remove([t.duong_dan])
}

/** Xếp một người vào phòng ban. Chỉ quản trị. */
export async function xepPhongChoNguoi(nguoiId: string, phongMa: string | null): Promise<void> {
  const { data, error } = await db().from('nguoi')
    .update({ phong_ban_ma: phongMa }).eq('id', nguoiId).select('id')
  if (error) throw error
  if (!data?.length) throw new Error('Không xếp được phòng — chỉ quản trị mới làm được.')
}

// ------------------------------------------------ đề xuất sửa văn skill

export interface DeXuatSkill {
  id: string
  chuan_ma: string
  van_cu: string
  van_moi: string
  ly_do: string
  bai_hoc_ids: string[]
  trang_thai: 'cho_duyet' | 'da_ap' | 'tu_choi'
  ly_do_tu_choi: string | null
  nguoi_duyet_id: string | null
  duyet_luc: string | null
  tao_luc: string
  chuan: { ten: string } | null
}

export async function layDeXuatSkill(): Promise<DeXuatSkill[]> {
  const { data, error } = await db().from('de_xuat_skill')
    .select('id,chuan_ma,van_cu,van_moi,ly_do,bai_hoc_ids,trang_thai,'
      + 'ly_do_tu_choi,nguoi_duyet_id,duyet_luc,tao_luc,chuan:chuan_ma(ten)')
    .order('tao_luc', { ascending: false }).limit(100)
  if (error) throw error
  return (data ?? []) as unknown as DeXuatSkill[]
}

/**
 * Áp đề xuất. Gọi hàm CSDL chứ không ghi hai lượt từ đây: hai lượt thì có thể
 * lượt đầu xong lượt sau hỏng, văn skill đã đổi mà đề xuất vẫn "chờ duyệt".
 */
export async function apDeXuatSkill(id: string): Promise<number> {
  const { data, error } = await db().rpc('ap_de_xuat_skill', { p_id: id })
  if (error) throw error
  return data as number
}

/** Từ chối. Lý do được giữ lại và nhét vào lời nhắc lượt sau. */
export async function tuChoiDeXuatSkill(id: string, lyDo: string): Promise<void> {
  const { data, error } = await db().from('de_xuat_skill')
    .update({ trang_thai: 'tu_choi', ly_do_tu_choi: lyDo, duyet_luc: new Date().toISOString() })
    .eq('id', id).eq('trang_thai', 'cho_duyet').select('id')
  if (error) throw error
  // RLS chặn update thì KHÔNG báo lỗi, chỉ 0 dòng.
  if (!data?.length) throw new Error('Không từ chối được — chỉ quản trị mới '
    + 'duyệt được, hoặc đề xuất này đã xử lý rồi.')
}

/** Bài học dẫn tới một đề xuất, để người duyệt biết vì sao AI muốn sửa. */
export async function layBaiHocTheoId(ids: string[]): Promise<{ id: string; noi_dung: string }[]> {
  if (ids.length === 0) return []
  const { data, error } = await db().from('bai_hoc')
    .select('id,noi_dung').in('id', ids)
  if (error) throw error
  return (data ?? []) as { id: string; noi_dung: string }[]
}


/** Mã các bước chuẩn của một agent — kho skill của phòng làm việc đó. */
export async function chuanTheoAgent(agentMa: string): Promise<string[]> {
  const { data, error } = await db().from('chuan_skill')
    .select('ma').eq('dang_dung', true).eq('agent_ma', agentMa)
  if (error) throw error
  return (data ?? []).map((c) => (c as { ma: string }).ma)
}

/**
 * Phiên chat đang mở của một phòng làm việc trong một dự án.
 *
 * Mỗi bộ (phòng ban × dự án × phòng làm việc) dùng CHUNG một phiên, nên cả
 * phòng nối tiếp được câu chuyện của nhau thay vì mỗi người một mạch riêng.
 * Lấy phiên mới chạm gần nhất; không có thì trả null và chỗ gọi tự mở phiên
 * mới ở lượt đầu.
 */
export async function layPhienPhong(
  phongMa: string, duAnId: string | null, agentMa?: string | null,
): Promise<string | null> {
  let q = db().from('phien_chat').select('id')
    .eq('phong_ban_ma', phongMa).order('sua_luc', { ascending: false }).limit(1)
  q = duAnId ? q.eq('du_an_id', duAnId) : q.is('du_an_id', null)
  q = agentMa ? q.eq('agent_ma', agentMa) : q.is('agent_ma', null)
  const { data, error } = await q
  if (error || !data?.length) return null
  return (data[0] as { id: string }).id
}

/** Các lượt đã lưu của một phiên, cũ trước mới sau. */
export async function layTinNhanPhien(
  phienId: string, gioiHan = 60,
): Promise<{ id: string; vai: string; noi_dung: NoiDungTin; tao_luc: string }[]> {
  const { data, error } = await db().from('tin_nhan')
    .select('id,vai,noi_dung,tao_luc')
    .eq('phien_id', phienId).order('tao_luc', { ascending: true }).limit(gioiHan)
  if (error) throw error
  return (data ?? []) as unknown as
    { id: string; vai: string; noi_dung: NoiDungTin; tao_luc: string }[]
}

/**
 * Nhờ hàm Edge rút chữ từ PDF hoặc ảnh bằng Gemini.
 *
 * Ném lỗi kèm câu của máy chủ chứ không nuốt: người dùng cần biết là chưa
 * đặt khoá, hay Gemini từ chối, hay tệp quá to — ba thứ sửa khác nhau.
 */
export async function rutChuTep(
  b64: string, loai: string, ten: string,
): Promise<string> {
  const { data, error } = await db().functions.invoke('doc-tep', {
    body: { b64, loai, ten },
  })
  if (error) throw error
  const d = data as { chu?: string; loi?: string }
  if (d?.loi) throw new Error(d.loi)
  return d?.chu ?? ''
}

export type VaiTro = 'quan_tri' | 'quan_ly' | 'nhan_vien' | 'chi_xem'

export const NHAN_VAI_TRO: Record<VaiTro, string> = {
  quan_tri: 'Quản trị',
  quan_ly: 'Quản lý',
  nhan_vien: 'Nhân viên',
  chi_xem: 'Chỉ xem',
}

export const TA_VAI_TRO: Record<VaiTro, string> = {
  quan_tri: 'Toàn quyền: tạo và xoá dự án, khách hàng, người dùng.',
  quan_ly: 'Quản lý dự án mình phụ trách: giao việc, duyệt, xoá việc.',
  nhan_vien: 'Tự nhận và làm việc của mình trong dự án mình tham gia.',
  chi_xem: 'Chỉ đọc. Không ghi được gì.',
}

/** Đổi vai trò. Ném lỗi nếu CSDL từ chối (xoá/sửa 0 dòng mà không báo lỗi). */
export async function doiVaiTro(nguoiId: string, vaiTro: VaiTro): Promise<void> {
  const { data, error } = await db().from('nguoi')
    .update({ vai_tro: vaiTro }).eq('id', nguoiId).select('id')
  if (error) throw error
  if (!(data ?? []).length) {
    throw new Error('Cơ sở dữ liệu từ chối đổi vai trò. Chỉ quản trị đổi được '
      + 'vai trò của người khác.')
  }
}

export async function doiQuyGio(nguoiId: string, gio: number): Promise<void> {
  const { data, error } = await db().from('nguoi')
    .update({ quy_gio_ngay: gio }).eq('id', nguoiId).select('id')
  if (error) throw error
  if (!(data ?? []).length) throw new Error('Cơ sở dữ liệu từ chối đổi quỹ giờ.')
}

export async function datDangLamViec(nguoiId: string, bat: boolean): Promise<void> {
  const { data, error } = await db().from('nguoi')
    .update({ dang_lam_viec: bat }).eq('id', nguoiId).select('id')
  if (error) throw error
  if (!(data ?? []).length) throw new Error('Cơ sở dữ liệu từ chối đổi trạng thái.')
}

/**
 * Mời một người qua email, kèm sẵn vai trò.
 *
 * Đi qua hàm Edge moi-nguoi chứ không gọi thẳng: tạo tài khoản đăng nhập
 * cần khoá máy chủ của Supabase, mà khoá đó bỏ qua toàn bộ RLS nên tuyệt
 * đối không được nằm trong bản web.
 *
 * veDiaChi là nơi link trong thư trỏ về — thường là chính app này. Địa chỉ
 * phải nằm trong danh sách Redirect URLs của Supabase, nếu không Supabase
 * sẽ lẳng lặng đẩy người ta về Site URL mặc định.
 */
export async function moiNguoi(
  email: string, vaiTro: VaiTro, veDiaChi?: string,
): Promise<{ email: string }> {
  const { data, error } = await db().functions.invoke('moi-nguoi', {
    body: { email: email.trim().toLowerCase(), vai_tro: vaiTro, ve_dia_chi: veDiaChi },
  })
  // supabase-js nuốt thân câu trả lời khi mã không phải 2xx; lý do thật
  // nằm trong error.context. doLoiHam moi nó ra.
  if (error) throw new Error(await doLoiHam(error))
  return (data ?? { email }) as { email: string }
}

export interface ThietBi {
  id: string
  nguoi_id: string
  ma_thiet_bi: string
  trinh_duyet: string | null
  he_dieu_hanh: string | null
  man_hinh: string | null
  tac_nhan: string | null
  lan_dau: string
  lan_cuoi: string
  thu_hoi_luc: string | null
  thu_hoi_boi: string | null
}

/**
 * Khai thiết bị này lên CSDL, hoặc cập nhật mốc dùng gần nhất.
 *
 * Trả về true nếu máy này ĐANG BỊ THU HỒI — chỗ gọi phải đăng xuất ngay.
 *
 * Không ném lỗi: app phải chạy được cả khi chưa chạy migration 0015 hoặc khi
 * mạng chập. Mất một dòng nhật ký thiết bị thì tiếc, chặn người ta vào làm
 * việc vì chuyện đó thì tệ hơn.
 */
export async function khaiThietBi(
  nguoiId: string, mo: Omit<ThietBi, 'id' | 'nguoi_id' | 'lan_dau' | 'lan_cuoi'
    | 'thu_hoi_luc' | 'thu_hoi_boi'>,
): Promise<boolean> {
  try {
    const { data, error } = await db().from('thiet_bi')
      .upsert({ ...mo, nguoi_id: nguoiId, lan_cuoi: new Date().toISOString() },
        { onConflict: 'nguoi_id,ma_thiet_bi' })
      .select('thu_hoi_luc')
    if (error) return false
    // RLS chặn upsert thì PostgREST trả 201 với thân rỗng: không có dòng nào
    // để đọc, và cũng không có cớ gì để đăng xuất người ta.
    const d = (data ?? [])[0] as { thu_hoi_luc: string | null } | undefined
    return Boolean(d?.thu_hoi_luc)
  } catch { return false }
}

/** Máy này còn bị thu hồi không. Gọi định kỳ, không chỉ lúc mở app. */
export async function mayBiThuHoi(nguoiId: string, maThietBi: string): Promise<boolean> {
  try {
    const { data, error } = await db().from('thiet_bi').select('thu_hoi_luc')
      .eq('nguoi_id', nguoiId).eq('ma_thiet_bi', maThietBi).maybeSingle()
    if (error || !data) return false
    return Boolean((data as { thu_hoi_luc: string | null }).thu_hoi_luc)
  } catch { return false }
}

/** Thiết bị của một người, hoặc của tất cả nếu bỏ trống (quản trị). */
export async function layThietBi(nguoiId?: string): Promise<ThietBi[]> {
  let q = db().from('thiet_bi').select('*').order('lan_cuoi', { ascending: false })
  if (nguoiId) q = q.eq('nguoi_id', nguoiId)
  const { data, error } = await q
  if (error) throw error
  return (data ?? []) as ThietBi[]
}

export async function thuHoiThietBi(id: string, boiAi: string): Promise<void> {
  const { data, error } = await db().from('thiet_bi')
    .update({ thu_hoi_luc: new Date().toISOString(), thu_hoi_boi: boiAi })
    .eq('id', id).select('id')
  if (error) throw error
  if (!(data ?? []).length) {
    throw new Error('Cơ sở dữ liệu từ chối thu hồi. Chỉ chủ máy hoặc quản trị '
      + 'thu hồi được.')
  }
}

/** Bỏ thu hồi, để máy đó đăng nhập lại được. */
export async function boThuHoi(id: string): Promise<void> {
  const { data, error } = await db().from('thiet_bi')
    .update({ thu_hoi_luc: null, thu_hoi_boi: null }).eq('id', id).select('id')
  if (error) throw error
  if (!(data ?? []).length) throw new Error('Cơ sở dữ liệu từ chối bỏ thu hồi.')
}

/* -------------------------------------- Xoá dự án và xoá khách hàng

   Chỉ quản trị. RLS đã chặn sẵn từ migration 0002 (du_an_xoa) và 0009
   (khach_xoa), cả hai dùng la_quan_tri() — đã dựng lại trên Postgres thật:
   tài khoản quản lý xoá cả bảng chỉ ra "DELETE 0", KHÔNG lỗi nào. Nên ở
   đây vẫn phải đếm lại số dòng thật xoá được, và màn vẫn phải tự giấu nút
   với người không phải quản trị.

   Hai lệnh xoá này khác hẳn nhau về sức tàn phá, nên hai hàm xem trước
   riêng chứ không gộp:

   - Xoá DỰ ÁN kéo theo 6 bảng, tất cả đều "on delete cascade": viec, kpi,
     phien_chat, ho_so_du_an, agent_du_an, thanh_vien_du_an. Nghĩa là mất
     luôn toàn bộ việc, KPI và đoạn chat của dự án đó.
   - Xoá KHÁCH HÀNG thì nhẹ hơn nhiều: du_an.khach_hang_id là "on delete
     set null", nên dự án KHÔNG mất, chỉ rơi mất liên kết khách. Nói rõ
     điều này, kẻo người ta tưởng xoá khách là xoá sạch dự án của khách. */

export interface SucTanPhaDuAn {
  viec: number
  kpi: number
  phienChat: number
  hoSo: number
  agent: number
  thanhVien: number
}

async function dem(bang: string, cot: string, giaTri: string): Promise<number> {
  const { count, error } = await db().from(bang)
    .select('*', { count: 'exact', head: true }).eq(cot, giaTri)
  if (error) throw error
  return count ?? 0
}

/** Đếm những gì sẽ mất theo dự án. Không xoá gì cả. */
export async function xemTruocXoaDuAn(duAnId: string): Promise<SucTanPhaDuAn> {
  const [viec, kpi, phienChat, hoSo, agent, thanhVien] = await Promise.all([
    dem('viec', 'du_an_id', duAnId),
    dem('kpi', 'du_an_id', duAnId),
    dem('phien_chat', 'du_an_id', duAnId),
    dem('ho_so_du_an', 'du_an_id', duAnId),
    dem('agent_du_an', 'du_an_id', duAnId),
    dem('thanh_vien_du_an', 'du_an_id', duAnId),
  ])
  return { viec, kpi, phienChat, hoSo, agent, thanhVien }
}

/** Số dự án sẽ rơi mất liên kết khi xoá khách. Dự án KHÔNG bị xoá. */
export async function xemTruocXoaKhach(khachId: string): Promise<{ duAn: number }> {
  return { duAn: await dem('du_an', 'khach_hang_id', khachId) }
}

/** Xoá một dự án. Ném lỗi nếu CSDL từ chối (xoá 0 dòng mà không báo lỗi). */
export async function xoaDuAn(id: string): Promise<void> {
  const { data, error } = await db().from('du_an').delete().eq('id', id).select('id')
  if (error) throw error
  if (!(data ?? []).length) {
    throw new Error('Cơ sở dữ liệu từ chối xoá dự án này. Chỉ tài khoản quản trị '
      + 'mới xoá được dự án.')
  }
}

/** Xoá một khách hàng. Dự án của khách KHÔNG bị xoá, chỉ mất liên kết. */
export async function xoaKhach(id: string): Promise<void> {
  const { data, error } = await db().from('khach_hang').delete().eq('id', id).select('id')
  if (error) throw error
  if (!(data ?? []).length) {
    throw new Error('Cơ sở dữ liệu từ chối xoá khách này. Chỉ tài khoản quản trị '
      + 'mới xoá được khách hàng.')
  }
}

/* ------------------------------------------------------- Dọn việc

   Xoá việc theo khoảng thời gian và theo dự án. Trước đây app KHÔNG có
   đường nào xoá việc: một lượt AI soạn nhầm 70 việc thì chỉ còn cách vào
   thẳng Supabase.

   Ba điều đã đo trên Postgres thật, và quyết định cách viết ở đây:

   1. viec.viec_cha_id là "on delete cascade". Xoá việc cha thì việc con
      BIẾN MẤT THEO, kể cả việc con nằm ngoài khoảng ngày đang chọn. Nên
      phần xem trước phải tìm và nêu riêng đám con bị xoá lây.
   2. RLS KHÔNG báo lỗi khi chặn xoá — dòng chỉ vô hình, câu lệnh xoá 0
      dòng và trả về thành công. Nên phải đếm lại số dòng thật xoá được,
      chứ "không có lỗi" không có nghĩa là đã xoá.
   3. Một lần INSERT nhiều việc thì mọi dòng mang CÙNG MỘT tao_luc (now()
      là mốc đầu giao dịch). Nhờ vậy một "cụm" = một lượt AI soạn lịch,
      nhận ra được chính xác, không phải đoán theo phút.                   */

/** Phạm vi dự án: tất cả, việc chưa gắn dự án, hoặc một dự án cụ thể. */
export type PhamViDuAn = 'tat_ca' | 'khong_du_an' | (string & {})

export interface LocDonViec {
  duAn: PhamViDuAn
  /** Lọc theo hạn, theo ngày bắt đầu, hay theo lúc việc được tạo. */
  truong: 'han' | 'bat_dau' | 'tao_luc'
  tu?: string | null
  den?: string | null
  /** Chỉ lấy việc do AI tạo. */
  chiAgent?: boolean
  /** Giữ lại việc đã xong — mặc định BẬT, vì xoá việc xong là xoá lịch sử. */
  giuViecXong?: boolean
}

export interface ViecSeXoa {
  id: string
  ten: string
  du_an_id: string | null
  han: string | null
  bat_dau: string | null
  trang_thai: string
  tu_agent: boolean
  tao_luc: string
  viec_cha_id: string | null
}

export interface XemTruocXoa {
  /** Việc khớp bộ lọc. */
  viec: ViecSeXoa[]
  /** Việc con NGOÀI bộ lọc nhưng sẽ bị xoá lây theo việc cha. */
  conLay: ViecSeXoa[]
}

const COT_XOA = 'id,ten,du_an_id,han,bat_dau,trang_thai,tu_agent,tao_luc,viec_cha_id'

/** Cộng một ngày, để chặn trên của khoảng timestamptz là "< ngày sau". */
function ngaySau(iso: string): string {
  const t = new Date(iso + 'T00:00:00Z')
  t.setUTCDate(t.getUTCDate() + 1)
  return t.toISOString().slice(0, 10)
}

/** Liệt kê việc sẽ bị xoá, KÈM đám con bị xoá lây. Không xoá gì cả. */
export async function xemTruocXoa(loc: LocDonViec): Promise<XemTruocXoa> {
  let q = db().from('viec').select(COT_XOA)
  if (loc.duAn === 'khong_du_an') q = q.is('du_an_id', null)
  else if (loc.duAn !== 'tat_ca') q = q.eq('du_an_id', loc.duAn)
  if (loc.chiAgent) q = q.eq('tu_agent', true)
  if (loc.giuViecXong !== false) q = q.neq('trang_thai', 'xong')
  if (loc.tu) q = q.gte(loc.truong, loc.tu)
  if (loc.den) {
    // tao_luc là timestamptz: "<= ngày" sẽ bỏ sót mọi việc tạo trong ngày
    // đó sau 00:00. Phải chặn bằng "< ngày hôm sau".
    q = loc.truong === 'tao_luc' ? q.lt(loc.truong, ngaySau(loc.den)) : q.lte(loc.truong, loc.den)
  }
  const { data, error } = await q.order('han', { ascending: true, nullsFirst: false })
  if (error) throw error
  const viec = (data ?? []) as ViecSeXoa[]

  // Tìm con bị xoá lây, theo từng lớp: con của con cũng mất.
  const trong = new Set(viec.map((v) => v.id))
  const conLay: ViecSeXoa[] = []
  let lop = viec.map((v) => v.id)
  for (let vong = 0; vong < 10 && lop.length; vong++) {
    const con: ViecSeXoa[] = []
    for (const me of chiaMe(lop, 100)) {
      const { data: d, error: e } = await db().from('viec').select(COT_XOA).in('viec_cha_id', me)
      if (e) throw e
      con.push(...((d ?? []) as ViecSeXoa[]))
    }
    const moi = con.filter((c) => !trong.has(c.id))
    if (!moi.length) break
    for (const c of moi) trong.add(c.id)
    conLay.push(...moi)
    lop = moi.map((c) => c.id)
  }
  return { viec, conLay }
}

export interface KetQuaXoa {
  /** Số dòng CSDL thật sự xoá, đếm lại từ kết quả trả về. */
  daXoa: number
  /** Số việc đã yêu cầu xoá. */
  yeuCau: number
}

/**
 * Xoá đúng những việc có id trong danh sách.
 *
 * Nhận id chứ không nhận bộ lọc: người dùng duyệt danh sách nào thì xoá
 * đúng danh sách đó. Chạy lại bộ lọc lúc xoá thì giữa hai thời điểm có thể
 * thêm việc mới lọt vào, và họ sẽ xoá thứ chưa từng nhìn thấy.
 */
export async function xoaViec(ids: string[]): Promise<KetQuaXoa> {
  let daXoa = 0
  // Chia mẻ: danh sách id đi trong URL, vài trăm id là vượt giới hạn độ dài.
  for (const me of chiaMe(ids, 100)) {
    const { data, error } = await db().from('viec').delete().in('id', me).select('id')
    if (error) throw error
    daXoa += (data ?? []).length
  }
  return { daXoa, yeuCau: ids.length }
}

function chiaMe<T>(ds: T[], co: number): T[][] {
  const ra: T[][] = []
  for (let i = 0; i < ds.length; i += co) ra.push(ds.slice(i, i + co))
  return ra
}

export interface CumAgent {
  /** Mốc tạo, dùng làm khoá của cụm. */
  tao_luc: string
  soViec: number
  duAnIds: (string | null)[]
  tenMau: string[]
  ids: string[]
}

/**
 * Gom việc do AI tạo thành từng CỤM — mỗi cụm là một lượt soạn lịch.
 *
 * Gom theo tao_luc nguyên vẹn, vì một lần ghi là một giao dịch và mọi dòng
 * trong đó mang đúng cùng một mốc.
 */
export async function layCumAgent(gioiHan = 40): Promise<CumAgent[]> {
  const { data, error } = await db().from('viec').select(COT_XOA)
    .eq('tu_agent', true).order('tao_luc', { ascending: false })
  if (error) throw error
  const theoMoc = new Map<string, ViecSeXoa[]>()
  for (const v of (data ?? []) as ViecSeXoa[]) {
    const c = theoMoc.get(v.tao_luc)
    if (c) c.push(v)
    else theoMoc.set(v.tao_luc, [v])
  }
  return [...theoMoc.entries()].slice(0, gioiHan).map(([tao_luc, ds]) => ({
    tao_luc,
    soViec: ds.length,
    duAnIds: [...new Set(ds.map((v) => v.du_an_id))],
    tenMau: ds.slice(0, 3).map((v) => v.ten),
    ids: ds.map((v) => v.id),
  }))
}

/* ---------------------------------------------- Ghi lại đoạn chat

   Hai bảng phien_chat và tin_nhan có từ đầu nhưng CHƯA TỪNG CÓ CHỖ NÀO GHI
   VÀO. Hậu quả: mọi đoạn chat chỉ sống trong bộ nhớ trình duyệt, F5 là mất
   sạch; mục "Gần đây" ở thanh bên luôn trống; và nhật ký chỉ hiện được
   "Sửa việc" từ trigger của bảng viec, không hiện nổi người ta đã hỏi gì
   hay gửi tệp nào.

   noi_dung là jsonb nên chở được cả câu, tệp đính kèm, skill đã dùng và
   các bước tiến trình — không phải đổi schema.                            */

/** Một tệp đã gửi kèm trong lượt chat. KHÔNG chứa nội dung tệp, chỉ chứa
 *  vết: nội dung có thể rất dài và là dữ liệu của khách. */
export interface TepDaGui {
  ten: string
  dai: number
  /** 'dinh_kem' người tự chọn tệp, 'drive' app đọc từ link dán trong câu. */
  nguon: 'dinh_kem' | 'drive'
}

export interface NoiDungTin {
  chu: string
  tep?: TepDaGui[]
  skill?: string[]
  /** Các bước app đã chạy trong lượt đó, lấy từ khối tiến trình. */
  buoc?: { ten: string; trangThai: string; ghiChu?: string }[]
}

/** Mở một phiên chat mới. Trả về id, hoặc null nếu không ghi được. */
export async function moPhien(
  nguoiId: string, tieuDe: string,
  kem?: { phong_ban_ma?: string | null; du_an_id?: string | null; agent_ma?: string | null },
): Promise<string | null> {
  const { data, error } = await db()
    .from('phien_chat')
    // Cắt tiêu đề: nó là câu đầu của người dùng, có thể dài cả nghìn chữ.
    .insert({
      nguoi_id: nguoiId, tieu_de: tieuDe.slice(0, 120),
      phong_ban_ma: kem?.phong_ban_ma ?? null,
      du_an_id: kem?.du_an_id ?? null,
      agent_ma: kem?.agent_ma ?? null,
    })
    .select('id')
  // RLS chặn insert thì PostgREST trả 201 với THÂN RỖNG, không có lỗi nào.
  // Phải soát độ dài, kẻo tưởng đã mở phiên rồi ghi tin nhắn vào hư không.
  if (error || !data?.length) return null
  return (data[0] as { id: string }).id
}

/**
 * Ghi một lượt vào phiên.
 *
 * KHÔNG ném lỗi: mất một dòng nhật ký thì tiếc, nhưng làm hỏng lượt chat
 * của người ta vì chuyện ghi nhật ký thì tệ hơn nhiều. Trả về true/false
 * để chỗ gọi biết mà nói ra nếu cần.
 */
export async function ghiTinNhan(
  phienId: string, vai: 'user' | 'assistant', noiDung: NoiDungTin,
  model?: string | null,
): Promise<boolean> {
  const { data, error } = await db().from('tin_nhan')
    .insert({ phien_id: phienId, vai, noi_dung: noiDung, model: model ?? null })
    .select('id')
  return !error && !!data?.length
}

/** Đẩy sua_luc của phiên lên, để danh sách "Gần đây" xếp đúng thứ tự. */
export async function chamPhien(phienId: string): Promise<void> {
  await db().from('phien_chat').update({ sua_luc: new Date().toISOString() }).eq('id', phienId)
}

export interface TinNhanDay {
  id: string
  vai: string
  noi_dung: NoiDungTin
  model: string | null
  tao_luc: string
}

export interface PhienDay extends PhienChat {
  tin_nhan: TinNhanDay[]
}

/** Phiên chat KÈM toàn bộ tin nhắn, cho màn nhật ký. */
export async function layPhienKemTin(gioiHan = 20): Promise<PhienDay[]> {
  const { data, error } = await db()
    .from('phien_chat')
    .select('*, tin_nhan(id, vai, noi_dung, model, tao_luc)')
    .order('sua_luc', { ascending: false }).limit(gioiHan)
  if (error) throw error
  // PostgREST không đảm bảo thứ tự bảng con, mà đọc hội thoại ngược thứ tự
  // thì vô nghĩa.
  return ((data ?? []) as PhienDay[]).map((p) => ({
    ...p,
    tin_nhan: [...(p.tin_nhan ?? [])].sort((a, b) => a.tao_luc.localeCompare(b.tao_luc)),
  }))
}

export interface DongNhatKy {
  id: number
  bang: string
  /** Cột trong CSDL tên là hanh_dong. Bản cũ chọn 'viec_lam' — cột không hề
   *  tồn tại, nên mọi lần gọi đều hỏng. Không ai thấy vì chưa màn nào dùng. */
  hanh_dong: string
  ban_ghi_id: string | null
  nguoi_id: string | null
  boi_agent: boolean
  tao_luc: string
}

/** Nhật ký của MỘT tài khoản. Không truyền nguoiId thì lấy của mọi người. */
export async function layNhatKy(gioiHan = 100, nguoiId?: string): Promise<DongNhatKy[]> {
  let q = db()
    .from('nhat_ky').select('id,bang,hanh_dong,ban_ghi_id,nguoi_id,boi_agent,tao_luc')
    .order('tao_luc', { ascending: false }).limit(gioiHan)
  if (nguoiId) q = q.eq('nguoi_id', nguoiId)
  const { data, error } = await q
  if (error) throw error
  return (data ?? []) as DongNhatKy[]
}

/* -------------------------------------------------------- La bàn dự án */

export async function layMucHoSo(): Promise<MucHoSo[]> {
  const { data, error } = await db()
    .from('muc_ho_so').select('*').eq('dang_dung', true).order('thu_tu')
  if (error) throw error
  return (data ?? []) as MucHoSo[]
}

/** Hồ sơ La bàn của mọi dự án mà người dùng thấy, để đếm tiến độ theo khách. */
export async function layHoSoTatCa(): Promise<HoSoDuAn[]> {
  const { data, error } = await db().from('ho_so_du_an').select('*')
  if (error) throw error
  return (data ?? []) as HoSoDuAn[]
}

export async function layHoSoDuAn(duAnId: string): Promise<HoSoDuAn[]> {
  const { data, error } = await db()
    .from('ho_so_du_an').select('*').eq('du_an_id', duAnId)
  if (error) throw error
  return (data ?? []) as HoSoDuAn[]
}

/**
 * Lưu nội dung một mục. Mỗi dự án mỗi mục chỉ một dòng (khoá duy nhất
 * du_an_id + muc_ma), nên dùng upsert: lần đầu là thêm, lần sau là sửa.
 *
 * PHẢI kiểm số dòng trả về. Khi RLS chặn một upsert, PostgREST vẫn trả
 * 201 Created với thân RỖNG — không hề có lỗi. Bản đầu của hàm này tin vào
 * "không lỗi", nên nhân viên sửa mục đã duyệt thì màn hình đóng lại êm ru như
 * đã lưu, trong khi cơ sở dữ liệu không đổi một chữ. Kiểm bằng trình duyệt mới
 * lòi ra, vì ở tầng SQL lệnh cũng "thành công" với 0 dòng.
 */
export async function luuMucHoSo(
  duAnId: string,
  mucMa: string,
  thayDoi: { noi_dung?: string | null; tep_github?: string | null; trang_thai?: TrangThaiHoSo },
): Promise<HoSoDuAn> {
  const { data, error } = await db()
    .from('ho_so_du_an')
    .upsert({ du_an_id: duAnId, muc_ma: mucMa, ...thayDoi }, { onConflict: 'du_an_id,muc_ma' })
    .select()
  if (error) throw error
  if (!data || data.length === 0) {
    throw new Error(
      'Không lưu được mục này — cơ sở dữ liệu từ chối. Thường là do mục đã ' +
      'được duyệt: phải nhờ quản lý dự án mở khoá rồi mới sửa tiếp được.',
    )
  }
  return data[0] as HoSoDuAn
}

/**
 * Duyệt hoặc trả về nháp.
 *
 * RLS chặn người không đủ quyền bằng cách làm DÒNG VÔ HÌNH, không ném lỗi:
 * lệnh chạy xong, đụng 0 dòng, Supabase trả về data rỗng. Vậy nên phải kiểm
 * data, không được coi "không lỗi" là "đã lưu".
 */
export async function datTrangThaiHoSo(
  id: string,
  trang_thai: TrangThaiHoSo,
  nguoiDuyetId: string | null,
): Promise<HoSoDuAn> {
  const them = trang_thai === 'da_duyet'
    ? { nguoi_duyet_id: nguoiDuyetId, duyet_luc: new Date().toISOString() }
    : { nguoi_duyet_id: null, duyet_luc: null }
  const { data, error } = await db()
    .from('ho_so_du_an').update({ trang_thai, ...them }).eq('id', id).select()
  if (error) throw error
  if (!data || data.length === 0) {
    throw new Error(
      'Không đổi được trạng thái mục này. Thường là do không đủ quyền: ' +
      'mục đã duyệt chỉ quản lý dự án hoặc quản trị mới mở khoá được.',
    )
  }
  return data[0] as HoSoDuAn
}

/* --------------------------------------------------------------- agent */

export async function layAgent(): Promise<Agent[]> {
  const { data, error } = await db()
    .from('agent').select('*').eq('dang_dung', true).order('thu_tu')
  if (error) throw error
  return (data ?? []) as Agent[]
}

export async function layAgentDuAn(duAnId: string): Promise<AgentDuAn[]> {
  const { data, error } = await db()
    .from('agent_du_an').select('*').eq('du_an_id', duAnId)
  if (error) throw error
  return (data ?? []) as AgentDuAn[]
}

/**
 * Mọi hàm ghi dưới đây PHẢI kiểm số dòng trả về, không được tin vào "không
 * lỗi". Khi RLS chặn, PostgREST trả 201/200 với thân RỖNG — xem ghi chú ở
 * luuMucHoSo. Nhân viên bấm "Chọn agent" mà màn hình im lặng là tưởng xong.
 */
function phaiCoDong<T>(data: T[] | null, viec: string): T {
  if (!data || data.length === 0) {
    throw new Error(
      `Không ${viec} được — cơ sở dữ liệu từ chối. Chọn agent và giao vai trò ` +
      'là việc của quản lý dự án hoặc quản trị.',
    )
  }
  return data[0]
}

export async function themAgentVaoDuAn(duAnId: string, agentMa: string): Promise<AgentDuAn> {
  const { data, error } = await db()
    .from('agent_du_an').insert({ du_an_id: duAnId, agent_ma: agentMa }).select()
  if (error) throw error
  return phaiCoDong(data, 'thêm agent vào dự án') as AgentDuAn
}

export async function giaoNguoiPhuTrach(
  id: string, nguoiId: string | null,
): Promise<AgentDuAn> {
  const { data, error } = await db()
    .from('agent_du_an').update({ nguoi_phu_trach_id: nguoiId }).eq('id', id).select()
  if (error) throw error
  return phaiCoDong(data, 'giao người phụ trách') as AgentDuAn
}

export async function boAgentKhoiDuAn(id: string): Promise<void> {
  const { data, error } = await db()
    .from('agent_du_an').delete().eq('id', id).select()
  if (error) throw error
  phaiCoDong(data, 'bỏ agent khỏi dự án')
}

/* --------------------------------------------------------- khách hàng */

export async function layKhachHang(): Promise<KhachHang[]> {
  const { data, error } = await db()
    .from('khach_hang').select('*').order('tao_luc', { ascending: false })
  if (error) throw error
  return (data ?? []) as KhachHang[]
}

export interface KhachMoi {
  ten: string
  nganh?: string | null
  website?: string | null
  dau_moi?: string | null
  phu_trach_id?: string | null
  nhan?: string[]
  goi_nganh?: string[]
}

/**
 * Thêm khách. Quản lý và quản trị vào thẳng 'chinh_thuc', nhân viên chỉ gửi
 * được bản 'cho_duyet' — đúng như anh dặn.
 *
 * Trạng thái do CHÍNH SÁCH RLS chốt, không phải do màn hình. Màn hình chỉ đổi
 * chữ trên nút cho khỏi nhầm; ai sửa được JavaScript trên trình duyệt vẫn
 * không vượt được cổng duyệt.
 */
export async function themKhachHang(
  k: KhachMoi, tuDuyet: boolean, nguoiDuyetId?: string | null,
): Promise<KhachHang> {
  // Quản lý thêm thẳng CHÍNH LÀ tự duyệt, nên ghi luôn người duyệt và mốc
  // duyệt. Không ghi thì trong CSDL có dòng 'chinh_thuc' mà không ai đứng tên
  // đã duyệt — về sau soát lại không biết hỏi ai.
  const duyet = tuDuyet
    ? { nguoi_duyet_id: nguoiDuyetId ?? null, duyet_luc: new Date().toISOString() }
    : {}
  const { data, error } = await db()
    .from('khach_hang')
    .insert({ ...k, trang_thai: tuDuyet ? 'chinh_thuc' : 'cho_duyet', ...duyet })
    .select()
  if (error) throw error
  if (!data || data.length === 0) {
    throw new Error(
      'Không thêm được khách — cơ sở dữ liệu từ chối. Nhân viên chỉ gửi được ' +
      'bản chờ duyệt; thêm thẳng thành khách chính thức là việc của quản lý.',
    )
  }
  return data[0] as KhachHang
}

export async function datTrangThaiKhach(
  id: string, trang_thai: TrangThaiKhach, nguoiDuyetId: string | null,
  ghi_chu_duyet?: string | null,
): Promise<KhachHang> {
  const them = trang_thai === 'cho_duyet'
    ? { nguoi_duyet_id: null, duyet_luc: null }
    : { nguoi_duyet_id: nguoiDuyetId, duyet_luc: new Date().toISOString() }
  const { data, error } = await db()
    .from('khach_hang')
    .update({ trang_thai, ghi_chu_duyet: ghi_chu_duyet ?? null, ...them })
    .eq('id', id).select()
  if (error) throw error
  if (!data || data.length === 0) {
    throw new Error('Không đổi được tình trạng khách này — duyệt khách là việc của quản lý.')
  }
  return data[0] as KhachHang
}

/* ----------------------------------------------------------- Dự án mới */

export interface DuAnMoiVao {
  ma: string
  ten: string
  khach_hang_id?: string | null
  loai?: LoaiDuAn
  ngay_bat_dau?: string | null
  ngay_ket_thuc?: string | null
  phu_trach_id?: string | null
  so_hop_dong?: string | null
  /** Tên miền chính, ví dụ vi-du.vn. Hàng đợi tự chạy cần nó để biết đang
   *  làm cho site nào; không có thì việc của dự án bị bỏ qua. */
  ten_mien?: string | null
}

/** Sửa tên miền của một dự án đã có. */
export async function doiTenMien(duAnId: string, mien: string | null): Promise<void> {
  const { data, error } = await db().from('du_an')
    .update({ ten_mien: mien }).eq('id', duAnId).select('id')
  if (error) throw error
  // RLS chặn update thì KHÔNG báo lỗi, chỉ 0 dòng.
  if (!data?.length) throw new Error('Không đổi được tên miền — cần quyền quản trị hoặc quản lý.')
}

/**
 * Thêm dự án, rồi THÊM NGAY THÀNH VIÊN.
 *
 * Chính sách du_an_doc là o_trong_du_an(id): ai không phải quản trị và không
 * có dòng trong thanh_vien_du_an thì KHÔNG NHÌN THẤY dự án. Tạo xong mà không
 * thêm thành viên thì người được giao mở app lên không thấy dự án của mình đâu
 * cả — mà cũng không có lỗi nào hiện ra, nên không ai đoán được tại sao.
 *
 * Người tạo và người phụ trách đều vào với cờ la_quan_ly, để còn chọn agent và
 * duyệt mục la bàn.
 */
export async function themDuAn(d: DuAnMoiVao, nguoiTaoId: string): Promise<DuAn> {
  const { data, error } = await db().from('du_an').insert(d).select()
  if (error) throw error
  if (!data || data.length === 0) {
    throw new Error(
      'Không thêm được dự án — cơ sở dữ liệu từ chối. Chỉ quản trị mới được ' +
      'mở dự án mới.',
    )
  }
  const duAn = data[0] as DuAn

  const ai = new Set<string>([nguoiTaoId])
  if (d.phu_trach_id) ai.add(d.phu_trach_id)
  const { error: eTv } = await db().from('thanh_vien_du_an').insert(
    [...ai].map((nguoi_id) => ({ du_an_id: duAn.id, nguoi_id, la_quan_ly: true })),
  )
  // Dự án đã tạo rồi. Báo rõ là thiếu thành viên, đừng nuốt lỗi: người phụ
  // trách sẽ không thấy dự án và không ai biết vì sao.
  if (eTv) {
    throw new Error(
      `Đã tạo dự án ${duAn.ma} nhưng chưa thêm được thành viên, nên người ` +
      `phụ trách chưa nhìn thấy dự án. Vào Nhóm của tôi thêm tay giúp. ` +
      `(${eTv.message})`,
    )
  }
  return duAn
}

/**
 * Nối một dự án có sẵn với khách trong bảng khach_hang.
 *
 * Dự án tạo trước khi có bảng khách chỉ có ô chữ `khach_hang` tự do, không
 * nối được với gì. Hàm này gắn id thật để màn Khách hàng đếm đúng.
 */
export async function ganKhachChoDuAn(
  duAnId: string, khachId: string | null,
): Promise<DuAn> {
  const { data, error } = await db()
    .from('du_an').update({ khach_hang_id: khachId }).eq('id', duAnId).select()
  if (error) throw error
  if (!data || data.length === 0) {
    throw new Error(
      'Không nối được dự án với khách — cơ sở dữ liệu từ chối. Việc này là ' +
      'của quản lý dự án hoặc quản trị.',
    )
  }
  return data[0] as DuAn
}

/* --------------------------------------------------------- hạn mức AI */

export interface HanMucDong {
  id: string
  luc: string
  nha: string
  mo_hinh: string | null
  con_luot: number | null
  tong_luot: number | null
  hoi_luot_giay: number | null
  con_token: number | null
  tong_token: number | null
  hoi_token_giay: number | null
  ton_vao: number | null
  ton_ra: number | null
}

/**
 * Ghi lại hạn mức đọc được từ lần gọi model vừa rồi.
 *
 * Ghi lặng lẽ: hỏng thì thôi, không được làm hỏng lượt chat. Đây là số phụ để
 * xem cho biết, không phải việc người dùng đang làm.
 */
export async function ghiHanMuc(
  d: Omit<HanMucDong, 'id' | 'luc'> & { nguoi_id: string },
): Promise<void> {
  const { error } = await db().from('han_muc_ai').insert(d)
  if (error) console.warn('Không ghi được hạn mức:', error.message)
}

/** Dòng mới nhất. Không có dòng nào thì trả null, đừng dựng số rỗng. */
export async function hanMucMoiNhat(): Promise<HanMucDong | null> {
  const { data, error } = await db()
    .from('han_muc_ai').select('*').order('luc', { ascending: false }).limit(1)
  if (error) throw error
  return (data?.[0] as HanMucDong) ?? null
}

/* ------------------------------------------------- Nhập skill (chuẩn nghề) */

/**
 * Thêm hoặc cập nhật một chuẩn nghề.
 *
 * Dùng upsert theo mã: nhập lại cùng một skill là CẬP NHẬT bản cũ, không đẻ
 * ra bản thứ hai cùng mã. Người ta sửa tệp skill rồi nhập lại là chuyện
 * thường, mà hai bản cùng mã thì không biết bản nào đang có hiệu lực.
 *
 * RLS chỉ cho quản trị và quản lý ghi. Nếu bị chặn, PostgREST trả về mảng
 * RỖNG chứ KHÔNG báo lỗi — nên phải soát độ dài, kẻo báo "đã lưu" mà chẳng
 * lưu gì.
 */
export async function luuChuan(c: {
  ma: string; ten: string; noi_dung: string; agent_ma?: string | null
}): Promise<void> {
  const { data, error } = await db()
    .from('chuan_skill')
    .upsert({
      ma: c.ma, ten: c.ten, noi_dung: c.noi_dung,
      agent_ma: c.agent_ma ?? null, dang_dung: true,
      sua_luc: new Date().toISOString(),
    }, { onConflict: 'ma' })
    .select()
  if (error) throw error
  if (!data || !data.length) {
    throw new Error('Không lưu được skill. Chỉ quản trị và quản lý mới nhập '
      + 'được skill — kiểm lại vai trò của tài khoản.')
  }
}

/**
 * Ghi một dòng định mức giờ. Trùng mã thì cập nhật.
 *
 * RLS của bảng dinh_muc_viec chỉ cho quản trị ghi. RLS KHÔNG báo lỗi khi
 * chặn — nó trả về 201 với thân rỗng, nên phải soi data.length, không thì
 * app báo "đã nạp" trong khi CSDL chẳng có gì.
 */
export async function luuDinhMuc(d: {
  ma: string; ten: string; gio_uoc: number; nhom?: string | null; ghi_chu?: string | null
}): Promise<void> {
  const { data, error } = await db()
    .from('dinh_muc_viec')
    .upsert({
      ma: d.ma, ten: d.ten, gio_uoc: d.gio_uoc,
      nhom: d.nhom ?? null, ghi_chu: d.ghi_chu ?? null,
    }, { onConflict: 'ma' })
    .select()
  if (error) throw error
  if (!data || !data.length) {
    throw new Error('Không lưu được định mức. Chỉ quản trị mới nạp được '
      + 'bảng định mức giờ — kiểm lại vai trò của tài khoản.')
  }
}

/** Nội dung đầy đủ của vài chuẩn, để dán vào prompt khi người dùng chọn. */
export async function layNoiDungChuan(dsMa: string[]): Promise<
  { ma: string; ten: string; noi_dung: string }[]
> {
  if (!dsMa.length) return []
  const { data, error } = await db()
    .from('chuan_skill').select('ma,ten,noi_dung')
    .in('ma', dsMa).eq('dang_dung', true)
  if (error) throw error
  return (data ?? []) as { ma: string; ten: string; noi_dung: string }[]
}

/* ------------------------------------------------- Danh sách model AI */

/**
 * Hỏi hàm agent xem khoá API đang gán vào app nhìn thấy những model nào.
 *
 * Trình duyệt KHÔNG giữ khoá — khoá nằm trong secret của Supabase — nên chỉ
 * hàm agent hỏi nhà cung cấp được. Đây chỉ là đường nhờ nó hỏi hộ.
 *
 * Cần hàm agent đã deploy bản mới. Chưa deploy thì lỗi nói rõ như vậy, chứ
 * không hiện một ô chọn trống để người dùng ngồi đoán.
 */
export async function layDanhSachModel(): Promise<{
  ben: string; macDinh: string | null; tho: unknown; khongLietKeDuoc: boolean
  lyDo: string | null
  /** Các bên hỏi được. Nhiều hơn một thì ô chọn chia cụm. */
  benCo: string[]
  /** Bên nào hỏi không được và vì sao — không làm mất các bên còn lại. */
  loiBen: Record<string, string>
}> {
  const { data, error } = await db().functions.invoke('agent', {
    body: { liet_ke_model: true },
  })
  if (error) throw new Error(await doLoiHam(error))
  const d = (data ?? {}) as Record<string, unknown>
  return {
    ben: typeof d.ben === 'string' ? d.ben : '',
    macDinh: typeof d.mac_dinh === 'string' ? d.mac_dinh : null,
    tho: d,
    khongLietKeDuoc: d.khong_liet_ke_duoc === true,
    lyDo: typeof d.ly_do === 'string' ? d.ly_do : null,
    benCo: Array.isArray(d.ben_co) ? d.ben_co.filter((x) => typeof x === 'string') : [],
    loiBen: d.loi_ben && typeof d.loi_ben === 'object'
      ? (d.loi_ben as Record<string, string>) : {},
  }
}

/* ------------------------------------------- soạn lịch tự động */

export interface KetQuaSoanLich {
  ben?: string
  chuan_da_dung?: string[]
  tu_ngay?: string
  den_ngay?: string
  so_du_an?: number
  so_de_xuat?: number
  bo_qua?: boolean
  ly_do?: string
  loi?: string
  chi_tiet?: { du_an: string; so_viec: number; de_xuat_id: string | null; loi?: string }[]
}

/**
 * Chạy lượt soạn lịch ngay, không chờ bộ hẹn giờ.
 *
 * Hàm trên máy chủ chỉ ghi vào de_xuat_lich, không ghi vào bảng viec, nên
 * bấm nút này không tạo việc nào cả — nó chỉ soạn sẵn để người duyệt xem.
 */
export async function soanLichNgay(tuNgay?: string, denNgay?: string, duAnId?: string)
  : Promise<KetQuaSoanLich> {
  const { data, error } = await db().functions.invoke('soan-lich', {
    body: { tu_ngay: tuNgay, den_ngay: denNgay, du_an_id: duAnId },
  })
  if (error) {
    // Hàm trả 412 khi kho chưa có skill. supabase-js gói nó thành lỗi chung,
    // nên phải moi thân ra mới nói đúng được nguyên nhân cho người dùng.
    const than = (data ?? {}) as KetQuaSoanLich
    throw new Error(than.loi || error.message)
  }
  const kq = data as KetQuaSoanLich
  if (kq?.loi) throw new Error(kq.loi)
  return kq
}
