/**
 * KHÔNG chạy với project Supabase thật. Chỉ chạy với cổng giả dưới máy.
 *
 * Kiểm nút "+ Model" cạnh "+ Google Drive": liệt kê đúng model mà khoá nhìn
 * thấy, và model đã chọn PHẢI thật sự đi lên hàm agent.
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

  const xin = []
  let soLanLietKe = 0
  await p.route('**/functions/v1/agent', async (r) => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS })
    const t = r.request().postDataJSON() || {}
    if (t.liet_ke_model) {
      soLanLietKe++
      return r.fulfill({ status: 200, contentType: 'application/json', headers: CORS,
        body: JSON.stringify({ ben: 'openai', mac_dinh: 'gpt-4o-mini', object: 'list', data: [
          { id: 'gpt-4o-mini', created: 1720000000 },
          { id: 'gpt-5', created: 1760000000 },
          { id: 'text-embedding-3-small', created: 1700000000 },
          { id: 'dall-e-3', created: 1690000000 },
        ] }) })
    }
    xin.push(t)
    await r.fulfill({ status: 200, contentType: 'application/json', headers: CORS,
      body: JSON.stringify({ tom_tat: 'Đã nhận.', ben: 'openai',
        mo_hinh: t.mo_hinh || 'gpt-4o-mini', ton: { vao: 0, ra: 0 }, y_dinh: [] }) })
  })

  await p.goto(G + '/#/', { waitUntil: 'networkidle' })
  await p.fill('input[type=email]', 'qt@ask.vn')
  await p.fill('input[type=password]', '123456')
  await p.click('button[type=submit]'); await p.waitForTimeout(2500)

  console.log('\n--- 1. Nút nằm cạnh + Google Drive ---')
  la('có nút + Model', await p.getByRole('button', { name: '+ Model' }).count() > 0)
  la('chưa bấm thì CHƯA hỏi nhà cung cấp lần nào', soLanLietKe === 0, String(soLanLietKe))

  console.log('\n--- 2. Bấm mới tải danh sách ---')
  await p.getByRole('button', { name: '+ Model' }).click()
  await p.waitForTimeout(2000)
  la('bấm rồi mới hỏi, đúng một lần', soLanLietKe === 1, String(soLanLietKe))
  const bang = await p.locator('main').innerText()
  la('có gpt-5', /gpt-5/.test(bang))
  la('có gpt-4o-mini', /gpt-4o-mini/.test(bang))
  la('nói rõ bên đang dùng', /openai/.test(bang))
  la('có lựa chọn Mặc định của hàm agent', /Mặc định của hàm agent/.test(bang))

  console.log('\n--- 3. Model không trò chuyện được thì không lẫn lên trên ---')
  la('embedding KHÔNG hiện mặc định', !/text-embedding/.test(bang), bang.slice(0, 400))
  la('nhưng NÓI RÕ còn bao nhiêu cái khác, không giấu im',
     /Hiện cả 2 model làm việc khác/.test(bang), bang.slice(0, 500))
  await p.getByRole('button', { name: /Hiện cả 2 model/ }).click()
  await p.waitForTimeout(600)
  const het = await p.locator('main').innerText()
  la('bấm vào thì hiện ra', /text-embedding-3-small/.test(het))
  la('và ghi rõ nó làm việc gì', /nhúng văn bản/.test(het))

  console.log('\n--- 4. Chọn model rồi gửi câu ---')
  await p.locator('button', { hasText: /^gpt-5$/ }).first().click()
  await p.waitForTimeout(600)
  la('nút đổi tên thành model đã chọn',
     await p.getByRole('button', { name: 'gpt-5', exact: true }).count() > 0)
  await p.locator('textarea').first().fill('tao 1 viec thu')
  await p.getByRole('button', { name: 'Gửi', exact: true }).click()
  await p.waitForTimeout(2500)
  la('có câu gửi lên', xin.length === 1, String(xin.length))
  la('MODEL ĐÃ CHỌN đi lên hàm agent', xin[0]?.mo_hinh === 'gpt-5', JSON.stringify(xin[0]?.mo_hinh))

  console.log('\n--- 5. Quay về mặc định thì KHÔNG gửi mo_hinh ---')
  await p.getByRole('button', { name: 'gpt-5', exact: true }).click()
  await p.waitForTimeout(1200)
  await p.locator('button', { hasText: 'Mặc định của hàm agent' }).first().click()
  await p.waitForTimeout(600)
  la('nút trở lại + Model', await p.getByRole('button', { name: '+ Model' }).count() > 0)
  la('tải lại danh sách lần hai thì KHÔNG hỏi lại mạng', soLanLietKe === 1, String(soLanLietKe))
  await p.locator('textarea').first().fill('tao 1 viec thu nua')
  await p.getByRole('button', { name: 'Gửi', exact: true }).click()
  await p.waitForTimeout(2500)
  la('câu thứ hai KHÔNG kèm mo_hinh rỗng',
     xin[1] && !('mo_hinh' in xin[1]), JSON.stringify(xin[1] || {}).slice(0, 150))

  await b.close()
  console.log(`\nTổng: ${dau} đậu, ${hong} hỏng`)
  process.exit(hong ? 1 : 0)
})().catch((e) => { console.error(e); process.exit(1) })
