/**
 * Khối ngữ cảnh đi tới được model, và hàm agent không tự đọc CSDL.
 *
 * ĐỪNG CHẠY VỚI SUPABASE THẬT.
 *
 * Phép quan trọng nhất: hàm agent KHÔNG tự tra bảng để dựng ngữ cảnh. Nó
 * chạy bằng khoá riêng, tự đọc là vượt qua RLS và gửi cho model cả dữ liệu
 * người gọi không có quyền xem.
 */

const CONG_GIA = 54414
let dau = 0, hong = 0
const chot = (ok: boolean, ten: string, them = '') => {
  if (ok) { dau++; console.log(`  ✓ ${ten}${them ? ' — ' + them : ''}`) }
  else { hong++; console.log(`  ✗ HỎNG ${ten}${them ? ' — ' + them : ''}`) }
}

let nhan: Record<string, unknown> = {}
const gia = Deno.serve({ port: CONG_GIA, onListen() {} }, async (r) => {
  nhan = await r.json()
  return new Response(JSON.stringify({
    stop_reason: 'end_turn',
    content: [{ type: 'text', text: JSON.stringify({
      tom_tat: 'Đã đối chiếu.',
      y_dinh: [{ loai: 'khong_hieu', ly_do: 'x', ten: null, so_luong: null,
        du_an: null, nguoi: null, han: null, som_nhat: null, gio_uoc: null,
        uu_tien: null, tu_ngay: null, den_ngay: null, ten_mien: null }],
    }) }],
    usage: { input_tokens: 1, output_tokens: 1 },
  }), { headers: { 'content-type': 'application/json' } })
})

Deno.env.set('ANTHROPIC_BASE_URL', `http://localhost:${CONG_GIA}`)
Deno.env.set('ANTHROPIC_API_KEY', 'KHOA-GIA-CHI-DE-KIEM')
Deno.env.set('SUPABASE_URL', 'http://localhost:54401')

const { xuLy } = await import('../functions/agent/index.ts')

const KHOI = 'DỮ LIỆU THẬT TRONG HỆ THỐNG (để đối chiếu, KHÔNG phải câu hỏi):\n\n'
  + 'DỰ ÁN ĐANG CHẠY (1):\n- ALPHA · Cong ty Alpha · alpha.vn\n'

// Hàm agent đòi thẻ đăng nhập, và PostgREST kiểm chữ ký, nên phải ký thật.
const BI_MAT = 'super-secret-jwt-token-with-at-least-32-characters-long'
const b64u = (b: Uint8Array | string) => {
  const x = typeof b === 'string' ? b : String.fromCharCode(...b)
  return btoa(x).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
const khoaKy = await crypto.subtle.importKey(
  'raw', new TextEncoder().encode(BI_MAT),
  { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
const sub = new TextDecoder().decode((await new Deno.Command('bash', {
  args: ['-c', `psql -h /tmp -p 54399 -U postgres -d asktest -tAc `
    + `"select id from nguoi where email='nv@vi-du.vn'"`],
}).output()).stdout).trim().split('\n')[0].trim()
const dauThe = `${b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))}.`
  + b64u(JSON.stringify({ sub, role: 'authenticated',
    exp: Math.floor(Date.now() / 1000) + 3600 }))
const THE = `Bearer ${dauThe}.${b64u(new Uint8Array(await crypto.subtle.sign(
  'HMAC', khoaKy, new TextEncoder().encode(dauThe))))}`

const goi = (than: unknown) => xuLy(new Request('http://x/agent',
  { method: 'POST',
    headers: { 'content-type': 'application/json', Authorization: THE },
    body: JSON.stringify(than) }))

console.log('\n— ngữ cảnh tới model —')
{
  const r = await goi({ cau: 'soan ke hoach', hom_nay: '2027-01-01', ngu_canh: KHOI })
  const nhac = String((nhan as { messages?: { content?: string }[] })
    .messages?.[0]?.content ?? '')
  chot(r.status === 200, 'hàm trả 200', `${r.status}`)
  chot(nhac.includes('ALPHA') && nhac.includes('alpha.vn'),
       'KHỐI NGỮ CẢNH NẰM TRONG LỜI NHẮC gửi model')
  chot(nhac.indexOf('DỮ LIỆU THẬT') < nhac.indexOf('Câu của người dùng'),
       'ngữ cảnh đứng TRƯỚC câu hỏi, không lẫn vào câu')
}
{
  // Không gửi ngữ cảnh thì lời nhắc phải sạch, không có nhãn thừa.
  nhan = {}
  await goi({ cau: 'tao 1 viec', hom_nay: '2027-01-01' })
  const nhac = String((nhan as { messages?: { content?: string }[] })
    .messages?.[0]?.content ?? '')
  chot(!nhac.includes('DỮ LIỆU THẬT'),
       'không có ngữ cảnh thì KHÔNG gắn nhãn rỗng vào lời nhắc')
}
{
  // Client là thứ sửa được, nên máy chủ phải cắt lần nữa.
  nhan = {}
  await goi({ cau: 'x', hom_nay: '2027-01-01', ngu_canh: 'B'.repeat(50_000) })
  const nhac = String((nhan as { messages?: { content?: string }[] })
    .messages?.[0]?.content ?? '')
  chot(nhac.length < 20_000, 'MÁY CHỦ CẮT ngữ cảnh quá dài', `${nhac.length} ký tự`)
}

console.log('\n— hàm agent không tự đọc CSDL —')
{
  const ma = await Deno.readTextFile('supabase/functions/agent/index.ts')
  chot(!/\/rest\/v1\//.test(ma) && !/from\('/.test(ma),
       'KHÔNG tự tra bảng nào — ngữ cảnh phải do client đọc dưới quyền người dùng')
}
{
  const yd = await Deno.readTextFile('supabase/functions/_shared/yDinh.ts')
  chot(/DỮ LIỆU THẬT TRONG HỆ THỐNG/.test(yd),
       'lời hệ thống có dạy model dùng khối ngữ cảnh')
  chot(/KHÔNG được bịa\s+thêm dự án/.test(yd), 'và cấm bịa dự án không có trong khối')
  chot(/MỘT DỰ ÁN KHÁC/.test(yd),
       'dặn đối chiếu tên dự án trong TỆP với dữ liệu thật')
}

await gia.shutdown()
console.log(hong ? `\n${hong} HỎNG / ${dau} đậu` : `\nTất cả đậu (${dau})`)
Deno.exit(hong ? 1 : 0)
