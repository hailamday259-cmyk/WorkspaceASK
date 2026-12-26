/**
 * Dịch lỗi gọi hàm agent sang câu nói rõ cần làm gì.
 *
 * Để riêng một tệp KHÔNG import gì, để bộ kiểm chạy được bằng node. Để trong
 * chay.ts thì nó kéo theo supabase.ts, mà tệp đó đọc import.meta.env — ngoài
 * Vite là nổ ngay.
 */
/**
 * Dịch lỗi gọi MỘT hàm Edge bất kỳ sang câu nói rõ cần làm gì.
 *
 * `ten` là tên hàm, `ghim` là mã dự án để lệnh deploy ghim đúng chỗ. Không
 * ghim thì lệnh chạy trên dự án máy đang link, mà link sai là lỗi im lặng:
 * deploy báo thành công, app vẫn không thấy hàm đâu.
 */
/**
 * Bóc câu lỗi mà hàm Edge đã viết sẵn trong thân phản hồi.
 *
 * Vì sao cần, và đây là lỗi đã cắn thật: supabase-js nuốt thân phản hồi khi
 * mã trả về không phải 2xx. Nó ném đúng một câu tiếng Anh —
 * "Edge Function returned a non-2xx status code" — trong khi hàm bên kia đã
 * viết sẵn một câu tiếng Việt nói rõ phải làm gì. Người dùng nhận câu vô
 * nghĩa, còn người sửa mã thì không có một chữ nào để lần. Y hệt bệnh
 * "Thử lại sau" của phần gọi model.
 *
 * supabase-js có đính Response thật vào trường context. Chỉ cần mở ra.
 */
export async function thanLoiHam(e: unknown): Promise<string> {
  const ctx = (e as { context?: unknown })?.context
  if (!(ctx instanceof Response)) return ''
  try {
    const o = JSON.parse(await ctx.clone().text()) as Record<string, unknown>
    if (typeof o.loi === 'string' && o.loi.trim()) return o.loi
  } catch { /* không phải JSON thì thôi */ }
  return ''
}

export function viCoHam(e: unknown, ten: string, ghim: string | null = null): string {
  const chu = (e instanceof Error ? e.message : String(e)).toLowerCase()
  const lenh = `npx supabase functions deploy ${ten} --use-api`
    + (ghim ? ` --remote=${ghim}` : '')
  const soat = `Soát xem đã deploy chưa: npx supabase functions list`
    + (ghim ? ` --remote=${ghim}` : '') + '.'
  if (/failed to send a request to the edge function/.test(chu))
    return `Trình duyệt KHÔNG với tới hàm ${ten} trên Supabase. Đây KHÔNG phải `
      + 'lỗi quyền Google — câu hỏi chưa đi tới Google lần nào. Nhiều khả năng '
      + `hàm chưa deploy. ${soat} Chưa có thì chạy: ${lenh}`
  if (/not found|404/.test(chu))
    return `Supabase báo không có hàm ${ten}. Chạy: ${lenh}`
  if (/failed to fetch|networkerror|load failed/.test(chu))
    return `Không gọi được hàm ${ten} — mất mạng hoặc Supabase chặn CORS.`
  if (/401|403|unauthor|forbidden/.test(chu))
    return `Hàm ${ten} từ chối phiên đăng nhập. Đăng xuất rồi vào lại.`
  if (/429|rate|quota|limit/.test(chu))
    return `Hàm ${ten} bị chặn vì quá nhiều lượt gọi. Chờ một lát rồi thử lại.`
  if (/timeout|timed out|aborted/.test(chu))
    return `Hàm ${ten} chạy quá lâu rồi dừng. Tài liệu có thể quá lớn.`
  return `Hàm ${ten} báo lỗi: ${e instanceof Error ? e.message : String(e)}.`
}

/** Dịch lỗi gọi hàm agent sang câu nói rõ cần làm gì. */
export function viCo(e: unknown): string {
  const chu = (e instanceof Error ? e.message : String(e)).toLowerCase()
  const duoi = ' Câu vẫn được đọc bằng bộ luật, chỉ hiểu các mẫu thường gặp.'
  // supabase-js ném đúng câu này khi trình duyệt KHÔNG VỚI TỚI hàm: chưa
  // deploy lần nào, hoặc CORS chặn. Bản đầu không bắt mẫu này nên rơi xuống
  // nhánh cuối, in nguyên câu tiếng Anh mà không mách làm gì.
  if (/failed to send a request to the edge function/.test(chu))
    return 'Không với tới hàm agent trên Supabase — nhiều khả năng chưa deploy ' +
      'lần nào. Chạy: npx supabase functions deploy agent.' + duoi
  if (/not found|404/.test(chu))
    return 'Hàm agent chưa được deploy lên Supabase. ' +
      'Chạy: npx supabase functions deploy agent.' + duoi
  if (/failed to fetch|networkerror|load failed/.test(chu))
    return 'Không gọi được hàm agent — mất mạng hoặc Supabase chặn CORS.' + duoi
  if (/401|403|unauthor|forbidden/.test(chu))
    return 'Hàm agent từ chối phiên đăng nhập. Đăng xuất rồi vào lại.' + duoi
  if (/429|rate|quota|limit/.test(chu))
    return 'Nhà cung cấp model báo hết hạn mức.' + duoi
  if (/503|chua_cau_hinh|chưa cấu hình/.test(chu))
    return 'Hàm agent chạy rồi nhưng chưa có khoá API. ' +
      'Chạy ./supabase/dat-khoa.sh để chèn khoá.' + duoi
  return `Hàm agent báo lỗi: ${e instanceof Error ? e.message : String(e)}.` + duoi
}
