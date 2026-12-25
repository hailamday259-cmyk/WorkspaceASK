/**
 * KHÔNG chạy với project Supabase thật. Chỉ chạy với cổng giả dưới máy.
 *
 * Kiểm ô chọn model khi app có khoá của NHIỀU bên.
 *
 * Lỗi đang sửa: trước đây hàm agent chỉ hỏi một bên — bên mà thứ tự ưu tiên
 * chọn ra. Đặt cả khoá OpenAI lẫn Gemini thì ô chọn chỉ hiện model OpenAI,
 * và trong giao diện KHÔNG có đường nào thấy model Gemini. Người dùng tưởng
 * khoá Gemini chưa ăn.
 *
 * Phần thứ hai còn quan trọng hơn: chọn một model Gemini thì câu phải đi
 * sang Gemini. Gửi tên model Gemini cho OpenAI là nhận 404 "model không tồn
 * tại" — nghe như khoá hỏng, trong khi chỉ là gõ nhầm cửa.
 */
const { chromium } = require('playwright')

const G = 'http://localhost:5178'
let dau = 0, hong = 0
const la = (t, ok, ct = '') => { if (ok) { dau++; console.log('  ĐẬU  ' + t) }
  else { hong++; console.log('  HỎNG ' + t + (ct ? ' — ' + ct : '')) } }

const CORS = { 'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, content-type, apikey, x-client-info',
  'access-control-allow-methods': 'POST, OPTIONS' }

;(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] })
  const p = await b.newPage({ viewport: { width: 1360, height: 1000 } })

  // Ghi lại thân mỗi lần gọi hàm agent, để soi xem `nha` có đi kèm không.
  const daGoi = []

  await p.route('**/functions/v1/agent', async (r) => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS })
    const t = r.request().postDataJSON() || {}
    daGoi.push(t)

    if (t.liet_ke_model) {
      return r.fulfill({ status: 200, contentType: 'application/json', headers: CORS,
        body: JSON.stringify({
          ben: 'openai',
          mac_dinh: 'gpt-4o-mini',
          ben_co: ['gemini', 'openai'],
          mac_dinh_ben: { gemini: 'gemini-2.5-flash', openai: 'gpt-4o-mini' },
          data: [
            { id: 'gpt-4o-mini', ben: 'openai' },
            { id: 'gpt-4o', ben: 'openai' },
            { id: 'text-embedding-3-small', ben: 'openai' },
            { id: 'gemini-2.5-flash', ben: 'gemini' },
            { id: 'gemini-2.5-pro', ben: 'gemini' },
          ],
          loi_ben: { claude: 'Khoá Claude đã bị thu hồi.' },
        }) })
    }
    await r.fulfill({ status: 200, contentType: 'application/json', headers: CORS,
      body: JSON.stringify({ tom_tat: 'Đã hiểu.', ben: t.nha || 'openai',
        mo_hinh: t.mo_hinh || 'gpt-4o-mini', ton: { vao: 0, ra: 0 }, y_dinh: [] }) })
  })

  await p.goto(G + '/#/', { waitUntil: 'networkidle' })
  await p.fill('input[type=email]', 'qt@ask.vn')
  await p.fill('input[type=password]', '123456')
  await p.click('button[type=submit]'); await p.waitForTimeout(2500)

  console.log('\n--- 1. Ô chọn hiện model của CẢ HAI bên ---')
  await p.getByRole('button', { name: '+ Model', exact: true }).click()
  await p.waitForTimeout(1500)
  const o = p.locator('main')
  const chu = await o.innerText()

  la('hiện model OpenAI', chu.includes('gpt-4o'), chu.slice(0, 500))
  la('hiện model Gemini', chu.includes('gemini-2.5-pro'), chu.slice(0, 500))
  la('nói rõ đang có 2 bên', /2 bên/.test(chu), chu.slice(0, 400))
  la('có tiêu đề cụm từng bên',
     /GEMINI \(GOOGLE\)|Gemini \(Google\)/i.test(chu) && /OPENAI/i.test(chu),
     chu.slice(0, 500))

  console.log('\n--- 2. Bên hỏi không được thì báo riêng, không nuốt cả danh sách ---')
  la('nói Claude hỏi không được', /Claude.*thu hồi|thu hồi/.test(chu), chu.slice(0, 600))
  la('vẫn còn danh sách của hai bên kia', chu.includes('gemini-2.5-flash'))

  console.log('\n--- 3. Tìm theo tên bên ---')
  await p.locator('input[placeholder="Tìm model…"]').fill('gemini')
  await p.waitForTimeout(400)
  // Soi theo NÚT, đừng soi theo chữ trên màn: 'gpt-4o-mini' còn xuất hiện
  // một lần nữa với tư cách model mặc định, ghi cạnh dòng "Mặc định của hàm
  // agent". Nó ở đó là đúng, không phải sót bộ lọc.
  la('lọc còn model Gemini',
     (await p.getByRole('button', { name: 'gemini-2.5-pro', exact: true }).count()) === 1)
  la('bỏ nút model OpenAI khỏi kết quả',
     (await p.getByRole('button', { name: 'gpt-4o', exact: true }).count()) === 0)
  la('tiêu đề cụm OpenAI cũng biến mất',
     !/OPENAI/i.test((await o.innerText()).split('Tìm model')[1] ?? ''))

  console.log('\n--- 4. Chọn model Gemini thì câu đi sang Gemini ---')
  await p.getByRole('button', { name: 'gemini-2.5-pro', exact: true }).click()
  await p.waitForTimeout(600)
  la('nút hiện model đã chọn',
     (await p.getByRole('button', { name: 'gemini-2.5-pro', exact: true }).count()) > 0)

  daGoi.length = 0
  await p.locator('textarea').first().fill('Thu mot cau bat ky')
  await p.getByRole('button', { name: 'Gửi', exact: true }).click()
  await p.waitForTimeout(2500)

  const cauGui = daGoi.find((t) => !t.liet_ke_model)
  la('có gửi câu lên hàm agent', !!cauGui, JSON.stringify(daGoi))
  la('gửi đúng tên model', cauGui?.mo_hinh === 'gemini-2.5-pro', JSON.stringify(cauGui))
  la('GỬI KÈM BÊN, không để hàm agent đoán', cauGui?.nha === 'gemini',
     JSON.stringify(cauGui))

  await b.close()
  console.log(`\nTổng: ${dau} đậu, ${hong} hỏng`)
  process.exit(hong ? 1 : 0)
})().catch((e) => { console.error(e); process.exit(1) })
