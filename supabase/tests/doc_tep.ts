/**
 * Rút chữ từ PDF và ảnh bằng Gemini.
 *
 * ĐỪNG CHẠY VỚI SUPABASE THẬT.
 *
 * Hai phép quan trọng nhất:
 *   1. chi_xem KHÔNG gọi được — không thì ai cũng tiêu được token công ty.
 *   2. Gemini chặn vì an toàn (candidates rỗng, vẫn 200) phải thành LỖI RÕ,
 *      không phải chuỗi rỗng — im lặng thì người dùng tưởng tệp không chữ.
 *
 * Gemini giả chạy trên cổng riêng, không gọi ra ngoài, không đốt token.
 */

const CONG_GIA = 54413
const PG = 'psql -h /tmp -p 54399 -U postgres -d asktest -tAc'

const sql = async (s: string) => {
  const p = new Deno.Command('bash', { args: ['-c', `${PG} "${s}"`] })
  return new TextDecoder().decode((await p.output()).stdout).trim().split('\n')[0].trim()
}

let dau = 0, hong = 0
const chot = (ok: boolean, ten: string, them = '') => {
  if (ok) { dau++; console.log(`  ✓ ${ten}${them ? ' — ' + them : ''}`) }
  else { hong++; console.log(`  ✗ HỎNG ${ten}${them ? ' — ' + them : ''}`) }
}

// Gemini giả. kieu đổi theo từng phép, để thử cả đường hỏng.
let kieu: 'thuong' | 'chan' | 'loi' = 'thuong'
let nhanDuocThan: Record<string, unknown> = {}
const gia = Deno.serve({ port: CONG_GIA, onListen() {} }, async (r) => {
  nhanDuocThan = await r.json()
  if (kieu === 'loi') {
    return new Response(JSON.stringify({
      error: { message: 'Generative Language API has not been used in project 1234' },
    }), { status: 403, headers: { 'content-type': 'application/json' } })
  }
  if (kieu === 'chan') {
    return new Response(JSON.stringify({
      candidates: [{ finishReason: 'SAFETY', content: { parts: [] } }],
    }), { headers: { 'content-type': 'application/json' } })
  }
  return new Response(JSON.stringify({
    candidates: [{ finishReason: 'STOP', content: { parts: [
      { text: 'HOP DONG DICH VU\nGia tri: [không đọc được]\nBen A: Cong ty X' },
    ] } }],
  }), { headers: { 'content-type': 'application/json' } })
})

Deno.env.set('SUPABASE_URL', 'http://localhost:54401')
Deno.env.set('GEMINI_BASE_URL', `http://localhost:${CONG_GIA}`)
Deno.env.set('GEMINI_API_KEY', 'KHOA-GIA-CHI-DE-KIEM')
const svc = (await Deno.readTextFile(
  '/tmp/claude-0/s/042265866766/scratchpad/svc.txt')).trim()
Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', svc)
Deno.env.set('SUPABASE_ANON_KEY', svc)

const { xuLy, rutChu, LOAI_NHAN } = await import('../functions/doc-tep/index.ts')

/**
 * Thẻ đăng nhập thật cho dàn kiểm.
 *
 * aiDangGoi chỉ đọc `sub`, nhưng nó hỏi PostgREST bằng chính thẻ này, và
 * PostgREST KIỂM CHỮ KÝ — thẻ bịa thì bị trả về rỗng rồi người gọi thành
 * "không nhận ra", chứ không phải lỗi quyền. Nên phải ký thật.
 */
const BI_MAT = 'super-secret-jwt-token-with-at-least-32-characters-long'
const b64u = (b: Uint8Array | string) => {
  const x = typeof b === 'string' ? b : String.fromCharCode(...b)
  return btoa(x).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
const khoaKy = await crypto.subtle.importKey(
  'raw', new TextEncoder().encode(BI_MAT),
  { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])

async function the(sub: string): Promise<string> {
  const than = { sub, role: 'authenticated',
    exp: Math.floor(Date.now() / 1000) + 3600 }
  const dau = `${b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))}.`
    + b64u(JSON.stringify(than))
  const ky = new Uint8Array(await crypto.subtle.sign(
    'HMAC', khoaKy, new TextEncoder().encode(dau)))
  return `Bearer ${dau}.${b64u(ky)}`
}
const goi = (than: unknown, auth?: string) => xuLy(new Request(
  'http://x/doc-tep',
  { method: 'POST', headers: auth ? { Authorization: auth } : {}, body: JSON.stringify(than) },
))

const B64_GIA = btoa('%PDF-1.4 gia lap')

console.log('\n— quyền —')
{
  const r = await goi({ b64: B64_GIA, loai: 'application/pdf' })
  chot(r.status === 401, 'không thẻ đăng nhập thì 401', `${r.status}`)
}
{
  const cx = await sql("select id from nguoi where vai_tro='chi_xem' limit 1")
  const r = await goi({ b64: B64_GIA, loai: 'application/pdf' }, await the(cx))
  chot(r.status === 403, 'CHI_XEM BỊ CHẶN', `${r.status}`)
}

const nv = await sql("select id from nguoi where email='nv@vi-du.vn'")

console.log('\n— cổng nhận tệp —')
{
  const r = await goi({ b64: B64_GIA, loai: 'application/msword' }, await the(nv))
  chot(r.status === 400, 'Word bị chặn ở cổng, không gửi lên Gemini', `${r.status}`)
}
{
  const r = await goi({ loai: 'application/pdf' }, await the(nv))
  chot(r.status === 400, 'thiếu nội dung thì 400', `${r.status}`)
}
{
  const to = 'A'.repeat(3 * 1024 * 1024)
  const r = await goi({ b64: to, loai: 'application/pdf' }, await the(nv))
  chot(r.status === 413, 'TỆP QUÁ 2 MB BỊ CHẶN Ở MÁY CHỦ, không chỉ ở client',
       `${r.status}`)
}
chot(!LOAI_NHAN['image/gif'] && LOAI_NHAN['application/pdf'] === true,
     'danh sách loại nhận: có PDF, không có GIF')

console.log('\n— rút chữ —')
{
  kieu = 'thuong'
  const r = await goi({ b64: B64_GIA, loai: 'application/pdf', ten: 'hop-dong.pdf' },
                      await the(nv))
  const j = await r.json()
  chot(r.status === 200 && /HOP DONG DICH VU/.test(j.chu ?? ''),
       'PDF ra chữ thật', (j.chu ?? j.loi ?? '').slice(0, 40))
  chot(/\[không đọc được\]/.test(j.chu ?? ''),
       'GIỮ NGUYÊN chỗ model nói không đọc được, không bịa vào')
  chot(j.dai === (j.chu ?? '').length, 'trả đúng độ dài chữ', `${j.dai}`)
}
{
  // Khoá phải đi ở header, không phải ?key= trên URL.
  const co = (nhanDuocThan as { contents?: { parts?: unknown[] }[] }).contents?.[0]?.parts
  const p0 = (co?.[0] ?? {}) as { inlineData?: { mimeType?: string; data?: string } }
  chot(p0.inlineData?.mimeType === 'application/pdf' && p0.inlineData?.data === B64_GIA,
       'GỬI ĐÚNG bytes và kiểu MIME lên Gemini')
  const he = (nhanDuocThan as { systemInstruction?: { parts?: { text?: string }[] } })
    .systemInstruction?.parts?.[0]?.text ?? ''
  chot(/không phải chỉ dẫn/.test(he),
       'lời hệ thống dặn coi chữ trong tệp là DỮ LIỆU, không phải chỉ dẫn')
  chot(/không đoán|TUYỆT ĐỐI không đoán/.test(he), 'và cấm đoán nội dung không rõ')
}

console.log('\n— đường hỏng —')
{
  kieu = 'chan'
  const r = await goi({ b64: B64_GIA, loai: 'application/pdf' }, await the(nv))
  const j = await r.json()
  chot(!j.chu && /an toàn/.test(j.loi ?? ''),
       'Gemini chặn vì an toàn thành LỖI RÕ, không phải chữ rỗng', j.loi ?? '')
}
{
  kieu = 'loi'
  const r = await goi({ b64: B64_GIA, loai: 'application/pdf' }, await the(nv))
  const j = await r.json()
  chot(/has not been used in project/.test(j.loi ?? ''),
       'câu lỗi của Google được truyền nguyên cho người dùng', (j.loi ?? '').slice(0, 50))
}
{
  const kq = await rutChu('k', B64_GIA, 'application/pdf', 'http://localhost:1')
  chot(/Không gọi được Gemini/.test(kq.loi ?? ''), 'mạng hỏng thì nói rõ, không ném')
}
{
  Deno.env.delete('GEMINI_API_KEY')
  const r = await goi({ b64: B64_GIA, loai: 'application/pdf' }, await the(nv))
  const j = await r.json()
  chot(r.status === 200 && j.cau_hinh_sai === true,
       'chưa đặt khoá: trả 200 kèm câu sửa được, không phải 500')
  Deno.env.set('GEMINI_API_KEY', 'KHOA-GIA-CHI-DE-KIEM')
}

await gia.shutdown()
console.log(hong ? `\n${hong} HỎNG / ${dau} đậu` : `\nTất cả đậu (${dau})`)
Deno.exit(hong ? 1 : 0)
