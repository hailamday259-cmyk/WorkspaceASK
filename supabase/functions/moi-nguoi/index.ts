/**
 * Gửi lời mời đăng nhập qua email, kèm sẵn vai trò.
 *
 * Vì sao phải là hàm Edge chứ không gọi thẳng từ trình duyệt: tạo tài khoản
 * đăng nhập cần KHOÁ MÁY CHỦ của Supabase. Khoá đó bỏ qua toàn bộ RLS — ai
 * có nó là đọc sửa xoá được mọi dữ liệu của mọi người. Nó phải nằm trong
 * secret của Supabase và không bao giờ rời máy chủ.
 *
 * Thứ tự hai bước ở đây là CÓ CHỦ Ý và không đảo được:
 *
 *   1. ghi lời mời (email + vai trò) vào bảng loi_moi
 *   2. mới bảo Supabase gửi thư
 *
 * Vì khi người ta bấm link và tài khoản được tạo, trigger trên auth.users
 * chạy NGAY và tra bảng loi_moi để biết cấp vai trò nào. Gửi thư trước mà
 * ghi lời mời sau thì có một khe thời gian người nhanh tay bấm link và rơi
 * về 'chi_xem'.
 *
 * Và vai trò KHÔNG đi trong user metadata: xem phần đầu migration 0016 —
 * metadata do trình duyệt người đăng ký gửi lên, tin nó là cho không quyền
 * quản trị.
 */

import { CORS, traLoiPreflight } from '../_shared/cors.ts'
import { coKhoaMayChu } from '../_shared/db.ts'
import { nguoiDangGoi } from '../_shared/aiDangGoi.ts'

const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...CORS, 'content-type': 'application/json' } })

const VAI_HOP_LE = ['quan_tri', 'quan_ly', 'nhan_vien', 'chi_xem'] as const
type Vai = (typeof VAI_HOP_LE)[number]

/** Kiểm email ở mức đủ dùng: có đúng một @, hai bên không rỗng, không khoảng
 *  trắng. Không cố viết regex RFC — nó dài, sai, và Supabase vẫn kiểm lại. */
export function emailHopLe(e: string): boolean {
  const s = e.trim()
  if (!s || /\s/.test(s) || s.length > 254) return false
  const phan = s.split('@')
  return phan.length === 2 && phan[0].length > 0 && phan[1].includes('.')
    && !phan[1].startsWith('.') && !phan[1].endsWith('.')
}

const URL_SB = Deno.env.get('SUPABASE_URL') ?? ''
const KHOA = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  ?? Deno.env.get('SUPABASE_SECRET_KEY') ?? ''

function dauMayChu(): HeadersInit {
  return {
    apikey: KHOA,
    authorization: `Bearer ${KHOA}`,
    'content-type': 'application/json',
  }
}

export const xuLy = async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return traLoiPreflight(req)
  if (req.method !== 'POST') return json({ loi: 'Chỉ nhận POST.' }, 405)

  const auth = req.headers.get('Authorization') ?? ''
  if (!auth.toLowerCase().startsWith('bearer ')) return json({ loi: 'Thiếu quyền.' }, 401)
  // Lọc đúng hàng của người gọi — xem _shared/aiDangGoi.ts để biết vì sao
  // không được quét cả bảng nguoi.
  const toi = await nguoiDangGoi(auth)
  if (!toi || toi.vai_tro !== 'quan_tri') {
    return json({ loi: 'Chỉ quản trị mời được người dùng.' }, 403)
  }
  if (!coKhoaMayChu) {
    return json({ loi: 'Thiếu SUPABASE_SERVICE_ROLE_KEY hoặc SUPABASE_SECRET_KEY.' }, 503)
  }

  let than: { email?: string; vai_tro?: string; ho_ten?: string; ve_dia_chi?: string }
  try { than = await req.json() } catch { return json({ loi: 'Thân yêu cầu không phải JSON.' }, 400) }

  const email = (than.email ?? '').trim().toLowerCase()
  const vai = than.vai_tro as Vai
  if (!emailHopLe(email)) return json({ loi: 'Email không hợp lệ.' }, 400)
  if (!VAI_HOP_LE.includes(vai)) return json({ loi: 'Vai trò không hợp lệ.' }, 400)

  // Thu hồi lời mời cũ còn treo cho chính email này, rồi ghi lời mời mới.
  // Chỉ mục duy nhất trên bảng chặn hai lời mời cùng treo, nên không dọn
  // trước thì câu ghi dưới sẽ hỏng.
  await fetch(`${URL_SB}/rest/v1/loi_moi?email=eq.${encodeURIComponent(email)}&dung_luc=is.null`, {
    method: 'DELETE', headers: dauMayChu(),
  })

  const rGhi = await fetch(`${URL_SB}/rest/v1/loi_moi`, {
    method: 'POST',
    headers: { ...dauMayChu(), prefer: 'return=representation' },
    body: JSON.stringify({ email, vai_tro: vai }),
  })
  if (!rGhi.ok) {
    return json({ loi: `Không ghi được lời mời: ${await rGhi.text()}` }, 500)
  }

  // Giờ mới bảo Supabase gửi thư.
  const rMoi = await fetch(`${URL_SB}/auth/v1/invite`, {
    method: 'POST',
    headers: dauMayChu(),
    body: JSON.stringify({
      email,
      data: than.ho_ten ? { ho_ten: than.ho_ten } : {},
      ...(than.ve_dia_chi ? { redirect_to: than.ve_dia_chi } : {}),
    }),
  })
  const chu = await rMoi.text()
  if (!rMoi.ok) {
    // Thư không gửi được thì lời mời treo lại cũng vô nghĩa — dọn đi, kẻo
    // lần sau mời lại bị chỉ mục duy nhất chặn mà không hiểu vì sao.
    await fetch(`${URL_SB}/rest/v1/loi_moi?email=eq.${encodeURIComponent(email)}&dung_luc=is.null`, {
      method: 'DELETE', headers: dauMayChu(),
    })
    // 422 của Supabase hầu hết là "email đã có tài khoản".
    if (rMoi.status === 422) {
      return json({ loi: 'Email này đã có tài khoản rồi. Đổi vai trò của họ '
        + 'ngay trong bảng bên dưới, không cần mời lại.' }, 409)
    }
    if (rMoi.status === 429) {
      return json({ loi: 'Supabase đang chặn vì gửi quá nhiều thư. Dự án chưa '
        + 'khai SMTP riêng thì mỗi giờ chỉ gửi được vài thư. Chờ rồi thử lại, '
        + 'hoặc khai SMTP ở Authentication → Emails.' }, 429)
    }
    return json({ loi: `Supabase không gửi được thư mời: ${chu}` }, 502)
  }

  return json({ ok: true, email, vai_tro: vai })
}

if (import.meta.main) Deno.serve(xuLy)
