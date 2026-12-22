/**
 * Gọi PostgREST bằng khoá máy chủ. Chỉ dùng trong Edge Function.
 *
 * Vì sao cần khoá máy chủ ở đây mà không dùng quyền người dùng: lần quét theo
 * lịch chạy lúc 2 giờ sáng, không có ai đăng nhập cả, nên không có auth.uid()
 * để RLS bám vào. Đây là chỗ duy nhất trong cả hệ thống dùng khoá đó, nó nằm
 * trong secret của Supabase và không bao giờ rời máy chủ.
 */

const URL_SB = Deno.env.get('SUPABASE_URL') ?? ''
// Supabase tự tiêm SUPABASE_SERVICE_ROLE_KEY vào Edge Function. Dự án dùng hệ
// khoá mới có thể cần đặt tay SUPABASE_SECRET_KEY (sb_secret_...).
const KHOA_MAY_CHU =
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Deno.env.get('SUPABASE_SECRET_KEY') ?? ''

export const coKhoaMayChu = Boolean(URL_SB && KHOA_MAY_CHU)

function dau(them: Record<string, string> = {}): HeadersInit {
  return {
    apikey: KHOA_MAY_CHU,
    authorization: `Bearer ${KHOA_MAY_CHU}`,
    'content-type': 'application/json',
    ...them,
  }
}

async function goi(duong: string, tuy: RequestInit = {}): Promise<unknown> {
  const r = await fetch(`${URL_SB}/rest/v1/${duong}`, tuy)
  if (!r.ok) throw new Error(`${tuy.method ?? 'GET'} ${duong} → ${r.status}: ${await r.text()}`)
  const t = await r.text()
  return t ? JSON.parse(t) : null
}

export const doc = <T>(duong: string) =>
  goi(duong, { headers: dau() }) as Promise<T[]>

export const them = <T>(bang: string, dong: unknown) =>
  goi(bang, {
    method: 'POST',
    headers: dau({ prefer: 'return=representation' }),
    body: JSON.stringify(dong),
  }) as Promise<T[]>

export const sua = <T>(duong: string, vá: unknown) =>
  goi(duong, {
    method: 'PATCH',
    headers: dau({ prefer: 'return=representation' }),
    body: JSON.stringify(vá),
  }) as Promise<T[]>
