/**
 * KHÔNG chạy với project Supabase thật, và KHÔNG gọi Google.
 *
 * Chạy THẬT hàm doc-drive với các kiểu cấu hình robot SAI, và chốt một điều:
 * nó KHÔNG được trả mã 5xx.
 *
 * Vì sao điều đó quan trọng: supabase-js nuốt thân phản hồi khi mã không
 * phải 2xx. Hàm trả 500 kèm câu "GOOGLE_SA_JSON không phải JSON hợp lệ" thì
 * người dùng chỉ nhận đúng một câu tiếng Anh — "Edge Function returned a
 * non-2xx status code" — và không biết phải sửa gì. Đó đúng là chuyện đã xảy
 * ra. Lỗi cấu hình là thứ người dùng sửa được, nên nó là KẾT QUẢ của lời
 * gọi, không phải sự cố của hàm.
 */

const CONG = 8000
let dau = 0, hong = 0
const la = (t: string, d: boolean, x = '') => {
  if (d) { dau++; console.log(`  ĐẬU  ${t}`) } else { hong++; console.log(`  HỎNG ${t}${x?` — ${x}`:''}`) }
}
async function chay(env: Record<string, string>, than: unknown) {
  const h = new Deno.Command(Deno.execPath(), {
    args: ['run', '--allow-all', '--no-check', 'supabase/functions/doc-drive/index.ts'],
    env, stdout: 'null', stderr: 'null',
  }).spawn()
  await new Promise((r) => setTimeout(r, 2200))
  try {
    const r = await fetch(`http://localhost:${CONG}/`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(than),
    })
    return { ma: r.status, d: await r.json() }
  } finally { h.kill(); await h.status }
}

console.log('\n--- Chưa cấu hình robot ---')
{
  const { ma, d } = await chay({}, { kiem_robot: true })
  la('vẫn trả 2xx', ma >= 200 && ma < 300, String(ma))
  la('nói rõ chưa đặt GOOGLE_SA_JSON', /GOOGLE_SA_JSON/.test(d.loi ?? ''), d.loi)
  la('và trấn an là đường công khai vẫn chạy', /công khai/.test(d.loi ?? ''), d.loi)
}

console.log('\n--- GOOGLE_SA_JSON dán hỏng (lỗi hay gặp nhất) ---')
{
  const { ma, d } = await chay({ GOOGLE_SA_JSON: '{"client_email": "a@vi-du.vn"' },
    { kiem_robot: true })
  la('KHÔNG trả 5xx — client sẽ thấy câu thật, không thấy "non-2xx"',
    ma >= 200 && ma < 300, String(ma))
  la('chỉ đúng tên biến phải sửa', /GOOGLE_SA_JSON/.test(d.loi ?? ''), d.loi)
}

console.log('\n--- GOOGLE_SA_JSON đúng JSON nhưng thiếu trường ---')
{
  const { ma, d } = await chay({ GOOGLE_SA_JSON: '{"client_email": "a@vi-du.vn"}' },
    { kiem_robot: true })
  la('vẫn 2xx', ma >= 200 && ma < 300, String(ma))
  la('nói rõ thiếu private_key', /private_key/.test(d.loi ?? ''), d.loi)
}

console.log(`\nTổng: ${dau} đậu, ${hong} hỏng`)
if (hong) Deno.exit(1)
