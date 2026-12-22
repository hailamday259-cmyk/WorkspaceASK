/**
 * Moi lý do thật ra khỏi lỗi của một Edge Function.
 *
 * Để riêng khỏi queries.ts vì file đó nhập supabase.ts, vốn đọc
 * import.meta.env ngay khi nạp — kiểm thử phần thuần này sẽ phải dựng cả Vite.
 */

/**
 * Moi lý do thật ra khỏi lỗi của Edge Function.
 *
 * supabase-js chỉ ném "Edge Function returned a non-2xx status code" và nhét
 * câu trả lời thật vào error.context — mà context là một Response, nên
 * context.body là luồng byte chứ không phải chữ. Đọc nhầm chỗ đó thì mọi lỗi
 * máy chủ đều hiện ra y hệt nhau, và người dùng không biết là hết hạn mức,
 * sai tên miền hay bộ chạy riêng chết.
 */
export async function doLoiHam(loi: unknown): Promise<string> {
  const ct = (loi as { context?: unknown })?.context
  const chung = (loi as { message?: string })?.message || 'Hàm máy chủ báo lỗi.'

  // Response thật: đọc thân ra chữ.
  if (ct && typeof (ct as Response).text === 'function') {
    try {
      const chu = await (ct as Response).clone().text()
      const r = docLoiTuChu(chu)
      if (r) return r
    } catch { /* đọc không được thì rơi xuống dưới */ }
  }
  // Vài phiên bản để sẵn thân ở dạng chữ hoặc object.
  const than = (ct as { body?: unknown })?.body
  if (typeof than === 'string') {
    const r = docLoiTuChu(than)
    if (r) return r
  }
  if (than && typeof than === 'object') {
    const l = (than as { loi?: unknown }).loi
    if (typeof l === 'string' && l) return l
  }
  return chung
}

/** Thân lỗi có thể là JSON {loi:...} hoặc chữ thường. */
function docLoiTuChu(chu: string): string | null {
  const c = chu.trim()
  if (!c) return null
  try {
    const o = JSON.parse(c) as { loi?: unknown; error?: unknown; message?: unknown }
    for (const v of [o.loi, o.error, o.message]) {
      if (typeof v === 'string' && v) return v
    }
  } catch { /* không phải JSON */ }
  return c.length > 300 ? c.slice(0, 300) + '…' : c
}
