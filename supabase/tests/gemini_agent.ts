/**
 * KHÔNG gọi Gemini thật. Dựng một Gemini GIẢ dưới máy rồi chạy chính hàm
 * agent vào đó, nên kiểm được thân yêu cầu gửi đi và cách đọc trả lời mà
 * không đốt credit.
 *
 * Kiểm những chỗ chỉ sai khi gọi thật mới lộ: lược đồ gửi lên đúng khuôn
 * Gemini chưa, khoá có đi ở header chứ không phải trên URL không, các kiểu
 * dừng bất thường có được dịch đúng không.
 *
 * Chạy: npm run test:gemini
 */
const CONG_GIA = 54410
// Deno.serve trong hàm không nhận cổng từ biến môi trường: mặc định 8000.
const CONG_HAM = 8000
let dau = 0, hong = 0
const la = (t: string, ok: boolean, ct = '') => {
  if (ok) { dau++; console.log('  ĐẬU  ' + t); return }
  hong++; console.log('  HỎNG ' + t + (ct ? ' — ' + ct : ''))
}

/** Yêu cầu cuối cùng mà hàm agent gửi sang "Gemini". */
let thay: { duong: string; khoa: string | null; than: any } | null = null
/** Trả lời mà Gemini giả sẽ đáp. Đổi được giữa các ca kiểm. */
let dap: { ma: number; than: unknown } = { ma: 200, than: {} }

const gia = Deno.serve({ port: CONG_GIA, onListen() {} }, async (r) => {
  const u = new URL(r.url)
  thay = {
    duong: u.pathname + u.search,
    khoa: r.headers.get('x-goog-api-key'),
    than: r.method === 'POST' ? await r.json() : null,
  }
  return new Response(JSON.stringify(dap.than),
    { status: dap.ma, headers: { 'content-type': 'application/json' } })
})

const ham = new Deno.Command(Deno.execPath(), {
  args: ['run', '--allow-all', '--no-check', 'supabase/functions/agent/index.ts'],
  env: {
    GEMINI_API_KEY: 'AIzaKHOA-GIA-CHI-DE-KIEM',
    GEMINI_BASE_URL: `http://localhost:${CONG_GIA}`,
    NHA_CUNG_CAP: 'gemini',
  },
  stdout: 'null', stderr: 'piped',
}).spawn()

await new Promise((r) => setTimeout(r, 2500))

const goi = (than: unknown) =>
  fetch(`http://localhost:${CONG_HAM}/`, {
    method: 'POST',
    headers: { authorization: 'Bearer phien-gia', 'content-type': 'application/json' },
    body: JSON.stringify(than),
  })

const Y = {
  loai: 'tao_viec', ten: 'Audit technical', so_luong: 1, du_an: 'Thu Nghiem',
  nguoi: null, han: '2027-02-01', som_nhat: null, gio_uoc: null, uu_tien: 3,
  tu_ngay: null, den_ngay: null, ly_do: null, ten_mien: null,
}
const OK = {
  candidates: [{
    finishReason: 'STOP',
    content: { parts: [{ text: JSON.stringify({ tom_tat: 'Tạo 1 việc.', y_dinh: [Y] }) }] },
  }],
  modelVersion: 'gemini-2.5-flash',
  usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 45 },
}

try {
  console.log('\n--- 1. Thân yêu cầu đúng khuôn Gemini ---')
  dap = { ma: 200, than: OK }
  let r = await goi({ cau: 'Audit technical cho Thu Nghiem', hom_nay: '2027-01-15' })
  let d = await r.json()
  la('gọi được, trả 200', r.status === 200, `${r.status} ${JSON.stringify(d).slice(0, 200)}`)
  la('đi đúng đường :generateContent',
     !!thay && thay.duong.includes('/v1beta/models/gemini-2.5-flash:generateContent'),
     thay?.duong ?? '')
  la('khoá đi ở HEADER, không nằm trên URL',
     thay?.khoa === 'AIzaKHOA-GIA-CHI-DE-KIEM' && !thay.duong.includes('AIza'),
     thay?.duong ?? '')
  const g = thay!.than.generationConfig
  la('có responseMimeType application/json', g?.responseMimeType === 'application/json')
  la('lược đồ KHÔNG còn additionalProperties',
     !JSON.stringify(g?.responseSchema ?? {}).includes('additionalProperties'))
  la('lược đồ KHÔNG còn mảng kiểu, dùng nullable',
     g?.responseSchema?.properties?.y_dinh?.items?.properties?.ten?.nullable === true
     && g?.responseSchema?.properties?.y_dinh?.items?.properties?.ten?.type === 'string')
  la('lời hệ thống đi ở systemInstruction',
     typeof thay!.than.systemInstruction?.parts?.[0]?.text === 'string'
     && thay!.than.systemInstruction.parts[0].text.length > 50)
  la('câu người dùng kèm ngày hôm nay',
     String(thay!.than.contents?.[0]?.parts?.[0]?.text).includes('2027-01-15'))

  console.log('\n--- 2. Đọc trả lời đúng ---')
  la('lấy được ý định', d.y_dinh?.length === 1 && d.y_dinh[0].ten === 'Audit technical')
  la('ghi đúng bên', d.ben === 'gemini', d.ben)
  la('ghi đúng model', d.mo_hinh === 'gemini-2.5-flash', d.mo_hinh)
  la('đếm được token', d.ton?.vao === 120 && d.ton?.ra === 45, JSON.stringify(d.ton))

  console.log('\n--- 3. Các kiểu hỏng phải nói đúng bệnh ---')
  dap = { ma: 200, than: { promptFeedback: { blockReason: 'SAFETY' } } }
  r = await goi({ cau: 'thử chặn đầu vào', hom_nay: '2027-01-15' })
  la('bị chặn ở đầu vào thì trả 422, không phải lỗi mạng', r.status === 422, String(r.status))

  dap = { ma: 200, than: { candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [] } }] } }
  r = await goi({ cau: 'thử cắt giữa chừng', hom_nay: '2027-01-15' })
  la('trả lời bị cắt thì không im lặng', r.status >= 400, String(r.status))

  dap = { ma: 200, than: {
    candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'xin chào, đây không phải JSON' }] } }] } }
  r = await goi({ cau: 'thử trả văn xuôi', hom_nay: '2027-01-15' })
  d = await r.json()
  la('trả văn xuôi thay vì JSON thì báo sai khuôn, không vỡ hàm',
     r.status === 422 && /khuôn/i.test(d.loi ?? ''), `${r.status} ${d.loi}`)

  dap = { ma: 400, than: { error: { code: 400, message: 'API key not valid. Please pass a valid API key.' } } }
  r = await goi({ cau: 'thử khoá sai', hom_nay: '2027-01-15' })
  d = await r.json()
  la('khoá sai: Gemini trả 400 nhưng app phải nói là lỗi khoá',
     r.status === 401 && /khoá/i.test(d.loi ?? ''), `${r.status} ${d.loi}`)
  la('câu báo lỗi KHÔNG lộ khoá', !JSON.stringify(d).includes('AIza'), JSON.stringify(d))

  console.log('\n--- 4. Liệt kê model ---')
  dap = { ma: 200, than: { models: [
    { name: 'models/gemini-2.5-flash', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-2.5-pro', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/text-embedding-004', supportedGenerationMethods: ['embedContent'] },
  ] } }
  r = await goi({ liet_ke_model: true })
  d = await r.json()
  la('bỏ model nhúng vector, chỉ giữ model sinh nội dung',
     d.data?.length === 2 && d.data.every((m: { id: string }) => m.id.startsWith('gemini-')),
     JSON.stringify(d.data))
  la('cắt tiền tố models/', d.data?.[0]?.id === 'gemini-2.5-flash', d.data?.[0]?.id)
  la('danh sách KHÔNG kèm khoá', !JSON.stringify(d).includes('AIza'))

  console.log('\n--- 5. Gộp model của mọi bên, và đi đúng bên đã chọn ---')
  {
    const r = await fetch(`http://localhost:${CONG_HAM}/`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer gia' },
      body: JSON.stringify({ liet_ke_model: true }),
    })
    const d = await r.json()
    const ds = (d.data ?? []) as { id: string; ben: string }[]
    la('mỗi dòng mang theo bên của nó', ds.length > 0 && ds.every((m) => m.ben),
      JSON.stringify(ds.slice(0, 3)))
    la('có liệt kê bên có khoá', (d.ben_co ?? []).includes('gemini'),
      JSON.stringify(d.ben_co))
    la('có model mặc định của từng bên', typeof d.mac_dinh_ben?.gemini === 'string',
      JSON.stringify(d.mac_dinh_ben))
  }


  console.log('\n--- 6. Tái hiện lỗi người dùng gặp: chat kèm tệp ---')
  {
    // Gemini 2.5 là model CÓ SUY NGHĨ, và token suy nghĩ tính vào trần đầu
    // ra. Tệp đính kèm dài làm nó nghĩ hết trần rồi trả về parts RỖNG kèm
    // finishReason MAX_TOKENS. Bản cũ biến cảnh này thành đúng một câu
    // "502 Không gọi được Gemini. Thử lại sau." — giấu nguyên nhân, và
    // khuyên thử lại cho một lỗi thử lại không bao giờ hết.
    dap = { ma: 200, than: {
      candidates: [{ content: { parts: [] }, finishReason: 'MAX_TOKENS' }],
      modelVersion: 'gemini-2.5-flash',
      usageMetadata: { promptTokenCount: 30000, candidatesTokenCount: 16000 },
    } }
    const r = await goi({ cau: 'Doc tep roi soan viec. ' + 'x'.repeat(30000), hom_nay: '2027-01-15' })
    const d = await r.json()
    la('KHÔNG còn nói "Thử lại sau"', !/thử lại sau/i.test(d.loi ?? ''), d.loi)
    la('nói đúng bệnh: hết chỗ viết', /hết chỗ viết/i.test(d.loi ?? ''), d.loi)
    la('nhắc chính câu đang quá dài', /ký tự/.test(d.loi ?? ''), d.loi)
    la('bày cách làm thật, không bảo chờ', /tệp nhỏ hơn|tách làm/.test(d.loi ?? ''), d.loi)
    dap = { ma: 200, than: {} }
  }

  console.log('\n--- 7. Trần đầu ra phải đủ cho model có suy nghĩ ---')
  {
    dap = { ma: 200, than: {
      candidates: [{ content: { parts: [{ text: JSON.stringify({ tom_tat: 'x', y_dinh: [Y] }) }] },
        finishReason: 'STOP' }],
    } }
    await goi({ cau: 'Mot cau ngan', hom_nay: '2027-01-15' })
    const tran = thay?.than?.generationConfig?.maxOutputTokens ?? 0
    la('trần đầu ra ít nhất 16.000 token', tran >= 16000, String(tran))
  }

  console.log('\n--- 8. Lỗi 400 thật của Gemini nói ra lý do ---')
  {
    dap = {
      ma: 400,
      than: { error: { code: 400, status: 'INVALID_ARGUMENT',
        message: 'Unknown name "abc" at generationConfig.' } },
    }
    const r = await goi({ cau: 'Mot cau ngan', hom_nay: '2027-01-15' })
    const d = await r.json()
    la('trả 400, không phải 502', r.status === 400, String(r.status))
    la('nêu nguyên văn lý do Gemini đưa', /Unknown name/.test(d.loi ?? ''), d.loi)
    la('nói rõ thử lại không hết', /thử lại không hết/.test(d.loi ?? ''), d.loi)
    la('vẫn KHÔNG lộ khoá', !JSON.stringify(d).includes('AIza'))
    dap = { ma: 200, than: {} }
  }

} finally {
  ham.kill()
  await ham.status
  await gia.shutdown()
}

console.log(`\nTổng: ${dau} đậu, ${hong} hỏng`)
Deno.exit(hong ? 1 : 0)