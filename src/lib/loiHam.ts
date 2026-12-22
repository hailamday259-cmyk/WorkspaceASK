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

/**
 * Dịch lỗi của Postgres/PostgREST sang một câu người đọc hiểu.
 *
 * Chặn bằng RLS trả về nguyên văn tiếng Anh kiểu "new row violates row-level
 * security policy (USING expression) for table ho_so_du_an". Người dùng đọc
 * câu đó không biết mình vừa làm sai gì và phải nhờ ai. Tệ hơn: nó lộ tên bảng
 * và tên chính sách ra màn hình.
 *
 * Chỉ dịch những mã đã gặp thật. Mã lạ thì trả nguyên văn còn hơn đoán bừa rồi
 * nói sai nguyên nhân.
 */
export function loiDocDuoc(loi: unknown, viec = 'làm việc này'): string {
  const ma = (loi as { code?: string })?.code
  const chu = (loi as { message?: string })?.message ?? String(loi)

  // 42501 — RLS từ chối. PGRST116 — không có dòng nào trả về, thường cũng là
  // RLS làm dòng vô hình.
  if (ma === '42501' || /row-level security/i.test(chu)) {
    return `Bạn không đủ quyền để ${viec}. Nếu mục đã được duyệt thì phải nhờ quản lý dự án mở khoá trước.`
  }
  if (ma === 'PGRST116') {
    return `Không có gì được lưu khi ${viec} — thường là do không đủ quyền. Nhờ quản lý dự án kiểm lại.`
  }
  if (ma === '23505') {
    return 'Mục này đã có rồi. Tải lại trang rồi sửa bản đang có thay vì thêm mới.'
  }
  if (ma === '23503') {
    return 'Dữ liệu liên quan không còn. Tải lại trang rồi thử lại.'
  }
  return chu
}
