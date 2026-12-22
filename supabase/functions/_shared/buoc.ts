/**
 * Tiến trình chạy model: kiểu dữ liệu một bước, và cách rút gọn kết quả
 * công cụ thành một dòng đọc được.
 *
 * Tách khỏi lam-viec/index.ts vì tệp đó gọi Deno.serve ngay khi nạp: kiểm thử
 * phần thuần này mà phải dựng cả máy chủ thì không gọi là kiểm thử nữa.
 */

/**
 * Một bước trong tiến trình: model gọi công cụ gì, với tham số nào, ra sao.
 * Đây là thứ người giao việc đọc để biết model dựa vào đâu mà viết, và là thứ
 * duy nhất truy được khi model viết sai.
 */
export interface Buoc {
  cong_cu: string
  tham_so: Record<string, unknown>
  tom_tat: string
  hong: boolean
  giay: number
}

/** Rút một câu ngắn mô tả kết quả, để không nhét cả trang HTML vào tiến trình. */
/**
 * Rút gọn kết quả một công cụ thành một dòng người đọc được.
 *
 * Đọc đúng hình dạng KetQuaTai trong web.ts: { url, ma, chuoi_chuyen_huong,
 * loai, dai, cat_bot, noi_dung, loi }. Đã viết sai một lần — đọc `html` và
 * `ma_trang_thai` vốn không tồn tại — nên mọi trang tải được đều báo "0 ký tự"
 * mà không hề có lỗi nào. Sai kiểu đó không làm vỡ gì, chỉ làm tiến trình nói
 * dối, nên để nguyên tên trường ở đây và kiểm bằng dữ liệu thật.
 */
export function tomTatKetQua(ten: string, kq: unknown): { tom_tat: string; hong: boolean } {
  const o = kq as Record<string, unknown> | null

  if (ten === 'tai_trang') return tomTatTrang(o)

  if (ten === 'bon_bien_the' && Array.isArray(o)) {
    const song = o.filter((x) => coNoiDung(x as Record<string, unknown> | null)).length
    return { tom_tat: `thử ${o.length} biến thể địa chỉ, ${song} biến thể trả nội dung`, hong: false }
  }

  if (ten === 'robots_sitemap' && o) {
    const noi = (x: unknown) => (coNoiDung(x as Record<string, unknown> | null) ? 'có' : 'không có')
    return {
      tom_tat: `robots.txt ${noi(o.robots)}, sitemap.xml ${noi(o.sitemap)}`,
      hong: false,
    }
  }

  if (o && typeof o.loi === 'string' && o.loi) return { tom_tat: cat(o.loi), hong: true }

  return { tom_tat: cat(JSON.stringify(kq ?? null)), hong: false }
}

/** Một bước tai_trang: mã trạng thái, độ dài, chuyển hướng, hoặc lỗi. */
function tomTatTrang(o: Record<string, unknown> | null): { tom_tat: string; hong: boolean } {
  if (!o) return { tom_tat: 'không có kết quả', hong: true }
  if (typeof o.loi === 'string' && o.loi) return { tom_tat: cat(o.loi), hong: true }

  const phan: string[] = []
  phan.push(`mã ${o.ma ?? '?'}`)

  const dai = typeof o.dai === 'number'
    ? o.dai
    : typeof o.noi_dung === 'string' ? (o.noi_dung as string).length : null
  if (dai !== null) phan.push(`${dai.toLocaleString('vi-VN')} ký tự`)
  if (o.cat_bot === true) phan.push('đã cắt bớt')

  const ch = o.chuoi_chuyen_huong
  if (Array.isArray(ch) && ch.length) phan.push(`qua ${ch.length} lần chuyển hướng`)

  // Mã 4xx/5xx không phải lỗi của công cụ: trang 404 là một phát hiện, không
  // phải một bước hỏng. Nên chỉ đánh dấu hỏng khi chính công cụ báo lỗi.
  return { tom_tat: phan.join(', '), hong: false }
}

function coNoiDung(x: Record<string, unknown> | null): boolean {
  return !!x && typeof x.noi_dung === 'string' && (x.noi_dung as string).length > 0
}

function cat(x: string): string {
  return x.length > 200 ? x.slice(0, 200) + '…' : x
}
