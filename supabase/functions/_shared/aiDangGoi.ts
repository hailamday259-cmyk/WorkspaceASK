/**
 * Xác định NGƯỜI GỌI của một hàm Edge, từ token họ gửi lên.
 *
 * LỖI MÀ FILE NÀY TỒN TẠI ĐỂ KHÔNG LẶP LẠI. Cách viết hiển nhiên là:
 *
 *     fetch('/rest/v1/nguoi?select=vai_tro', { authorization: auth })
 *       .then(ds => ds.find(x => x.vai_tro))
 *
 * Nhìn thì tưởng "đọc vai trò của người gọi". Thực ra không. Chính sách
 * nguoi_doc cho PHÉP MỌI NGƯỜI ĐÃ ĐĂNG NHẬP đọc cả bảng, nên câu đó trả về
 * TẤT CẢ mọi người, và .find lấy hàng ĐẦU TIÊN — không liên quan gì tới
 * người đang gọi. Chỉ cần trong bảng có một quản trị là mọi tài khoản, kể
 * cả Chỉ xem, đều qua được cửa kiểm.
 *
 * Nên phải lọc đúng hàng của mình: đọc sub trong JWT rồi id=eq.<sub>.
 *
 * Giải mã sub mà không tự kiểm chữ ký là an toàn: ngay sau đó hàm đọc bảng
 * nguoi BẰNG CHÍNH token ấy, và Supabase mới là nơi kiểm chữ ký — token giả
 * thì lệnh đọc trả 401, không ra được hàng nào, và toi.id !== sub chặn nốt.
 */

/** Đọc sub trong phần giữa của JWT. Không kiểm chữ ký: xem ghi chú ở trên. */
export function docSub(token: string): string | null {
  const phan = token.split('.')
  if (phan.length !== 3) return null
  try {
    const b = phan[1].replace(/-/g, '+').replace(/_/g, '/')
    const than = JSON.parse(atob(b + '='.repeat((4 - (b.length % 4)) % 4)))
    const s = than?.sub
    return typeof s === 'string' && /^[0-9a-f-]{36}$/.test(s) ? s : null
  } catch {
    return null
  }
}

export interface NguoiGoi { id: string; vai_tro: string; dang_lam_viec?: boolean }

/** Hàng trong bảng nguoi của CHÍNH người gọi, hoặc null. */
export async function nguoiDangGoi(auth: string): Promise<NguoiGoi | null> {
  if (!auth.toLowerCase().startsWith('bearer ')) return null
  const sub = docSub(auth.slice(7).trim())
  if (!sub) return null
  const r = await fetch(
    `${Deno.env.get('SUPABASE_URL')}/rest/v1/nguoi?id=eq.${encodeURIComponent(sub)}` +
      `&select=id,vai_tro,dang_lam_viec`,
    { headers: { apikey: Deno.env.get('SUPABASE_ANON_KEY') ?? '', authorization: auth } },
  )
  if (!r.ok) return null
  const ds = await r.json()
  const toi = Array.isArray(ds) ? (ds[0] as NguoiGoi | undefined) : undefined
  return toi && toi.id === sub ? toi : null
}
