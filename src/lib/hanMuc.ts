/**
 * Đọc hạn mức OpenAI từ header của chính lần gọi vừa rồi.
 *
 * OpenAI KHÔNG có khái niệm "5 giờ" hay "phần trăm tuần" — bản mẫu bịa ra con
 * số đó. Thứ thật mà OpenAI đưa ra là mấy header đi kèm mỗi lần gọi:
 *
 *   x-ratelimit-limit-requests      60
 *   x-ratelimit-remaining-requests  59
 *   x-ratelimit-reset-requests      1s
 *   x-ratelimit-limit-tokens        150000
 *   x-ratelimit-remaining-tokens    149984
 *   x-ratelimit-reset-tokens        6m0s
 *
 * ĐIỀU PHẢI NHỚ, và là lý do có hàm cuRoi(): mấy số này tả CỬA SỔ NGẮN quanh
 * lúc gọi (thường tính bằng phút), và chỉ đúng tại thời điểm gọi. Không gọi
 * gì nữa thì cửa sổ trôi qua, hạn mức đã hồi, mà số cũ vẫn nằm đó. Vẽ số cũ
 * như số hiện tại là dựng lại đúng cái đồng hồ bịa vừa bỏ đi — chỉ khác là lần
 * này nó bịa bằng dữ liệu thật đã hết hạn.
 *
 * Tài liệu OpenAI cũng chỉ nói "Responses CAN include" mấy header này, nên
 * thiếu header là chuyện bình thường, không phải lỗi.
 */

export interface HanMuc {
  conLuot: number | null
  tongLuot: number | null
  hoiLuotGiay: number | null
  conToken: number | null
  tongToken: number | null
  hoiTokenGiay: number | null
}

export const TRONG_RONG: HanMuc = {
  conLuot: null, tongLuot: null, hoiLuotGiay: null,
  conToken: null, tongToken: null, hoiTokenGiay: null,
}

/** Có đọc được chữ nào không? Không thì đừng ghi một dòng rỗng vào CSDL. */
export function coSo(h: HanMuc): boolean {
  return Object.values(h).some((v) => v !== null)
}

export function docSo(s: string | null | undefined): number | null {
  if (s === null || s === undefined) return null
  const t = s.trim()
  if (!/^\d+$/.test(t)) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

/**
 * Đổi "6m0s", "500ms", "1d2h3m4s" thành số giây.
 *
 * Phải bắt "ms" TRƯỚC "m", không thì 500ms đọc thành 500 phút — sai gấp 60
 * nghìn lần, và sai về phía khiến người ta tưởng phải chờ rất lâu.
 */
export function docGiay(s: string | null | undefined): number | null {
  if (s === null || s === undefined) return null
  const t = s.trim().toLowerCase()
  if (!t) return null
  if (/^\d+(\.\d+)?$/.test(t)) return Number(t)          // chỉ có số thì coi là giây
  // Phải khớp TOÀN BỘ chuỗi. Chỉ dò từng mẩu rồi cộng lại thì "khoảng 6m" vẫn
  // ra 360 giây — bộ kiểm bắt đúng ca này. Chữ lạ ở đâu cũng là không đọc
  // được, và trả null còn hơn đoán một con số nhìn như thật.
  if (!/^(\d+(?:\.\d+)?(?:ms|[dhms]))+$/.test(t)) return null
  let tong = 0
  for (const k of t.matchAll(/(\d+(?:\.\d+)?)(ms|[dhms])/g)) {
    const n = Number(k[1])
    const don = k[2]
    tong += don === 'ms' ? n / 1000 : don === 's' ? n
          : don === 'm' ? n * 60 : don === 'h' ? n * 3600 : n * 86400
  }
  return tong
}

export function docHeader(lay: (ten: string) => string | null | undefined): HanMuc {
  return {
    conLuot: docSo(lay('x-ratelimit-remaining-requests')),
    tongLuot: docSo(lay('x-ratelimit-limit-requests')),
    hoiLuotGiay: docGiay(lay('x-ratelimit-reset-requests')),
    conToken: docSo(lay('x-ratelimit-remaining-tokens')),
    tongToken: docSo(lay('x-ratelimit-limit-tokens')),
    hoiTokenGiay: docGiay(lay('x-ratelimit-reset-tokens')),
  }
}

/** Phần trăm ĐÃ DÙNG. Thiếu số hoặc tổng bằng 0 thì trả null, không đoán 0%. */
export function phanTramDaDung(con: number | null, tong: number | null): number | null {
  if (con === null || tong === null || tong <= 0) return null
  const p = Math.round(((tong - con) / tong) * 100)
  return Math.min(100, Math.max(0, p))
}

/**
 * Số đọc lúc `luc` còn nói được gì về bây giờ không?
 *
 * Cửa sổ hạn mức ngắn, nên quá cửa sổ là số cũ vô nghĩa — hạn mức đã hồi rồi.
 * Lấy cửa sổ dài nhất đọc được, cộng chút dư; không có thì lấy 60 giây.
 */
export function cuRoi(h: HanMuc, luc: Date, bayGio: Date): boolean {
  const cua = Math.max(h.hoiLuotGiay ?? 0, h.hoiTokenGiay ?? 0, 60)
  return (bayGio.getTime() - luc.getTime()) / 1000 > cua
}

export function nhanHoi(giay: number | null): string {
  if (giay === null) return ''
  if (giay < 1) return 'dưới 1 giây'
  if (giay < 60) return `${Math.round(giay)} giây`
  if (giay < 3600) return `${Math.round(giay / 60)} phút`
  return `${(giay / 3600).toFixed(1)} giờ`
}
