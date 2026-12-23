/**
 * Dịch lỗi gọi hàm agent sang câu nói rõ cần làm gì.
 *
 * Để riêng một tệp KHÔNG import gì, để bộ kiểm chạy được bằng node. Để trong
 * chay.ts thì nó kéo theo supabase.ts, mà tệp đó đọc import.meta.env — ngoài
 * Vite là nổ ngay.
 */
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
