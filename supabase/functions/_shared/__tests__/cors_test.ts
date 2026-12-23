/**
 * Kiểm CORS — chỗ đã làm chat chết mà nhìn như "hàm chưa deploy".
 *
 * supabase-js gắn x-client-info vào mọi yêu cầu. Preflight không cho header
 * đó thì trình duyệt chặn yêu cầu thật, fetch bị từ chối, và supabase-js báo
 * "Failed to send a request to the Edge Function".
 */
import { assert, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts'
import { CORS, HEADER_MAC_DINH, traLoiPreflight } from '../cors.ts'

const hoi = (h: string) =>
  new Request('https://x/functions/v1/agent', {
    method: 'OPTIONS',
    headers: { origin: 'https://a.pages.dev', 'access-control-request-method': 'POST',
               'access-control-request-headers': h },
  })

Deno.test('preflight cho đúng những header trình duyệt hỏi', () => {
  const r = traLoiPreflight(hoi('authorization, content-type, apikey, x-client-info'))
  assertEquals(r.status, 204)
  assertEquals(r.headers.get('access-control-allow-headers'),
               'authorization, content-type, apikey, x-client-info')
})

Deno.test('BẪY CŨ: x-client-info phải được cho qua', () => {
  const r = traLoiPreflight(hoi('authorization, x-client-info'))
  assert(r.headers.get('access-control-allow-headers')!.includes('x-client-info'))
})

Deno.test('header lạ về sau cũng không chết lần nữa', () => {
  const r = traLoiPreflight(hoi('authorization, x-supabase-api-version, x-moi-toanh'))
  assert(r.headers.get('access-control-allow-headers')!.includes('x-moi-toanh'))
})

Deno.test('preflight không nêu gì thì dùng danh sách mặc định, có x-client-info', () => {
  const r = traLoiPreflight(new Request('https://x', { method: 'OPTIONS' }))
  assertEquals(r.headers.get('access-control-allow-headers'), HEADER_MAC_DINH)
  assert(HEADER_MAC_DINH.includes('x-client-info'))
})

Deno.test('danh sách mặc định có đủ thứ supabase-js gửi', () => {
  for (const h of ['authorization', 'content-type', 'apikey', 'x-client-info']) {
    assert(HEADER_MAC_DINH.includes(h), `thiếu ${h}`)
  }
})

Deno.test('phản hồi thường vẫn có Allow-Origin', () => {
  assert(CORS['Access-Control-Allow-Origin'])
})

Deno.test('preflight có Max-Age để trình duyệt khỏi hỏi lại mỗi lần', () => {
  assert(traLoiPreflight(hoi('authorization')).headers.get('access-control-max-age'))
})
