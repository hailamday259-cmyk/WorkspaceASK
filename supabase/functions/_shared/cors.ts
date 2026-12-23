/**
 * Header CORS cho mọi hàm Edge.
 *
 * ĐÂY LÀ CHỖ ĐÃ LÀM CHAT CHẾT MÀ KHÔNG AI ĐOÁN RA. Bản cũ khai cứng:
 *
 *   'Access-Control-Allow-Headers': 'authorization, content-type, apikey'
 *
 * Thiếu `x-client-info`. Mà supabase-js GẮN header đó vào mọi yêu cầu nó gửi.
 * Nên trình duyệt hỏi trước (preflight): "cho gửi authorization, content-type,
 * apikey, x-client-info chứ?" — hàm đáp lại một danh sách KHÔNG có
 * x-client-info, và trình duyệt CHẶN luôn yêu cầu thật.
 *
 * Bị chặn ở trình duyệt thì fetch bị từ chối, và supabase-js báo đúng một câu:
 * "Failed to send a request to the Edge Function" — câu mà ai đọc cũng tưởng
 * là hàm chưa deploy. Hàm deploy rồi, chạy tốt, gọi bằng curl vẫn ra kết quả;
 * chỉ riêng trình duyệt là không vào được.
 *
 * Vì sao bộ kiểm cũ không bắt được: nó chạy với cổng giả dưới máy, mà cổng giả
 * trả CORS rộng rãi. Phải gọi hàm THẬT từ trình duyệt mới lòi ra.
 *
 * Nay preflight phản chiếu lại đúng những header trình duyệt hỏi, nên
 * supabase-js có thêm header mới cũng không chết lần nữa. Phản chiếu KHÔNG nới
 * quyền gì: thứ quyết định ai gọi được vẫn là JWT và RLS, không phải CORS.
 */

/** Dùng khi preflight không nêu header nào. Phải có x-client-info. */
export const HEADER_MAC_DINH =
  'authorization, content-type, apikey, x-client-info, x-supabase-api-version'

/** Header gắn vào mọi phản hồi thường. Trình duyệt chỉ đọc Allow-Origin ở đây. */
export const CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': Deno.env.get('CORS_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers': HEADER_MAC_DINH,
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

/** Phản hồi cho preflight: phản chiếu đúng danh sách header được hỏi. */
export function traLoiPreflight(req: Request): Response {
  const hoi = req.headers.get('access-control-request-headers')
  return new Response(null, {
    status: 204,
    headers: {
      ...CORS,
      'Access-Control-Allow-Headers': hoi && hoi.trim() ? hoi : HEADER_MAC_DINH,
      'Access-Control-Max-Age': '86400',
    },
  })
}
