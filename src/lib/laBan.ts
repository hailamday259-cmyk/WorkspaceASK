import type { HoSoDuAn, MucHoSo, TrangThaiHoSo } from './database.types'

/** Một dòng La bàn: mục trong danh mục, kèm bản của dự án đang xem (nếu có). */
export interface DongLaBan {
  muc: MucHoSo
  /** Bản của dự án này. null nghĩa là chưa ai mở mục này ra điền. */
  ban: HoSoDuAn | null
  /** Chưa có bản thì coi như nháp — giống ảnh thiết kế: 11 mục, 11 nháp. */
  trang_thai: TrangThaiHoSo
}

export interface DemLaBan {
  daDuyet: number
  choDuyet: number
  nhap: number
  tong: number
}

/**
 * Ghép danh mục với nội dung của một dự án.
 *
 * Đi từ DANH MỤC chứ không từ nội dung: mục chưa ai đụng vào vẫn phải hiện ra,
 * nếu không thì dự án mới mở ra trống trơn và không ai biết cần điền những gì.
 */
export function gopLaBan(muc: MucHoSo[], hoSo: HoSoDuAn[]): DongLaBan[] {
  const theoMa = new Map(hoSo.map((h) => [h.muc_ma, h]))
  return [...muc]
    .sort((a, b) => a.thu_tu - b.thu_tu)
    .map((m) => {
      const ban = theoMa.get(m.ma) ?? null
      return { muc: m, ban, trang_thai: ban?.trang_thai ?? 'nhap' }
    })
}

export function demLaBan(dong: DongLaBan[]): DemLaBan {
  let daDuyet = 0, choDuyet = 0
  for (const d of dong) {
    if (d.trang_thai === 'da_duyet') daDuyet++
    else if (d.trang_thai === 'cho_duyet') choDuyet++
  }
  return { daDuyet, choDuyet, nhap: dong.length - daDuyet - choDuyet, tong: dong.length }
}

/**
 * Nội dung để hiện trên thẻ tóm tắt.
 *
 * CHỈ trả nội dung của bản ĐÃ DUYỆT. Agent đọc bản đã duyệt, nên thẻ tóm tắt
 * cũng phải vậy — hiện nháp lên thẻ là người đọc tưởng đã chốt rồi đi làm theo.
 * Có nháp thì chỉ báo là "có nháp", không hé nội dung.
 */
export function noiDungDaDuyet(d: DongLaBan): string | null {
  return d.trang_thai === 'da_duyet' ? (d.ban?.noi_dung ?? null) : null
}

export function coNhap(d: DongLaBan): boolean {
  return d.trang_thai !== 'da_duyet' && !!d.ban?.noi_dung?.trim()
}

export const NHAN_TRANG_THAI_HO_SO: Record<TrangThaiHoSo, string> = {
  nhap: 'Nháp',
  cho_duyet: 'Chờ duyệt',
  da_duyet: 'Đã duyệt',
}
