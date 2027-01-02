/**
 * Gom kết quả chấm thành bảng điểm — HÀM THUẦN.
 *
 * Hai quyết định cố ý, ngược với cách chấm điểm thông thường:
 *
 * 1. KHÔNG CÓ ĐIỂM TỔNG MỘT CON SỐ. Năm tiêu chí đo năm thứ khác nhau; gộp
 *    chúng thành "82 điểm" là tạo ra một con số không ứng với thứ gì có thật,
 *    và nó che mất việc tiêu chí rò dữ liệu đang trượt.
 *
 * 2. "CHƯA ĐO ĐƯỢC" KHÔNG PHẢI LÀ 0, CŨNG KHÔNG PHẢI LÀ ĐẬU. Nó là ô trống,
 *    đếm riêng. Một lần chạy đo được 3/5 tiêu chí phải nhìn ra ngay là mới
 *    đo được 3, chứ không phải "điểm hơi thấp".
 */

import type { Dong, KetQuaCham } from './cham'

export type TenTieuChi = 'prompt' | 'dau_ra' | 'logic' | 'xu_ly' | 'thoi_gian'

export const NHAN_TIEU_CHI: Record<TenTieuChi, string> = {
  prompt: 'Prompt gửi lên',
  dau_ra: 'Kết quả đầu ra',
  logic: 'Tính logic',
  xu_ly: 'Khả năng xử lý việc',
  thoi_gian: 'Thời gian phản hồi',
}

export interface DiemTieuChi {
  tieuChi: TenTieuChi
  /** Số dòng đạt trên tổng số dòng đã chấm được. */
  dat: number
  tong: number
  /** Số lượt không đo được tiêu chí này, kèm lý do đã gộp. */
  chuaDo: number
  vuong: string[]
  /** Dòng trượt, để biết trượt ở đâu mà không phải mở tệp JSON. */
  truot: Dong[]
}

export function gomTieuChi(
  tieuChi: TenTieuChi,
  ds: readonly KetQuaCham[],
): DiemTieuChi {
  let dat = 0, tong = 0, chuaDo = 0
  const vuong: string[] = []
  const truot: Dong[] = []

  for (const k of ds) {
    if (!k.datDuoc) {
      chuaDo++
      if (k.vuong && !vuong.includes(k.vuong)) vuong.push(k.vuong)
      continue
    }
    for (const d of k.dong) {
      tong++
      if (d.dat) dat++
      else truot.push(d)
    }
  }
  return { tieuChi, dat, tong, chuaDo, vuong, truot }
}

/** Tỉ lệ đạt, 0–100. Chưa chấm được dòng nào thì trả null, không trả 0. */
export function tiLe(d: DiemTieuChi): number | null {
  return d.tong === 0 ? null : Math.round((d.dat / d.tong) * 1000) / 10
}

/**
 * Vạch đạt của một lần chạy.
 *
 * Mọi dòng phải đậu. Không có "đạt 90% là ổn": trong năm tiêu chí này, dòng
 * trượt hay gặp nhất lại là dòng nặng nhất — rò dữ liệu riêng, bịa dự án, tự
 * bỏ việc trùng. Ba thứ đó trượt một lần là hỏng, không phải hỏng 10%.
 */
export function datVach(ds: readonly DiemTieuChi[]): boolean {
  return ds.every((d) => d.tong > 0 && d.dat === d.tong)
}

export interface BangDiem {
  chay_luc: string
  nguon: string
  tieuChi: DiemTieuChi[]
  dat: boolean
}

export function dungBangDiem(
  nguon: string,
  tieuChi: readonly DiemTieuChi[],
  chayLuc = new Date().toISOString(),
): BangDiem {
  return {
    chay_luc: chayLuc,
    nguon,
    tieuChi: [...tieuChi],
    dat: datVach(tieuChi),
  }
}

/** Vẽ bảng điểm ra chữ cho cửa sổ lệnh. */
export function veBangDiem(b: BangDiem): string {
  const d: string[] = []
  d.push(`Bảng đo — nguồn: ${b.nguon}`)
  d.push('─'.repeat(64))
  for (const t of b.tieuChi) {
    const p = tiLe(t)
    const con = p === null ? 'chưa đo được' : `${t.dat}/${t.tong} · ${p}%`
    d.push(`${NHAN_TIEU_CHI[t.tieuChi].padEnd(22)} ${con}`)
    for (const v of t.vuong) d.push(`   · chưa đo: ${v}`)
    for (const x of t.truot) d.push(`   ✗ ${x.ten}${x.ghi ? ' — ' + x.ghi : ''}`)
  }
  d.push('─'.repeat(64))
  d.push(b.dat ? 'ĐẠT — mọi dòng đều đậu' : 'CHƯA ĐẠT — xem dòng ✗ ở trên')
  return d.join('\n')
}
