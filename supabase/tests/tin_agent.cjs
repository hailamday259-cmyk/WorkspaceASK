/**
 * KHÔNG chạy với project Supabase thật. Chỉ chạy với cổng giả dưới máy.
 *
 * Kiểm dòng "Máy agent" ở chân thanh bên: thử kết nối được thì nó phải đổi
 * ngay, và gọi hỏng thì phải đổi lại — chứ không ghi cứng "chưa nối".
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
  const p = await b.newPage({ viewport: { width: 1360, height: 950 } })

  let cheDo = 'ok'
  await p.route('**/functions/v1/agent', async (r) => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS })
    if (cheDo === 'hong') return r.abort('failed')
    await r.fulfill({ status: 200, contentType: 'application/json', headers: CORS,
      body: JSON.stringify({ tom_tat: 'Tạo 1 việc tên là kiểm tra kết nối',
        ben: 'openai', mo_hinh: 'gpt-4o-mini', ton: { vao: 0, ra: 0 }, y_dinh: [] }) })
  })

  await p.goto(G + '/#/', { waitUntil: 'networkidle' })
  await p.fill('input[type=email]', 'qt@ask.vn')
  await p.fill('input[type=password]', '123456')
  await p.click('button[type=submit]'); await p.waitForTimeout(2500)

  const chan = () => p.locator('aside, nav').locator('button', { hasText: 'Máy agent' }).first()

  console.log('\n--- 1. Chưa thử lần nào ---')
  let chu = await chan().innerText()
  la('ban đầu nói CHƯA THỬ, không nói sai là chưa nối', /chưa thử/i.test(chu), chu)

  console.log('\n--- 2. Thử kết nối được ---')
  await p.goto(G + '/#/may-agent', { waitUntil: 'networkidle' })
  await p.waitForTimeout(1200)
  await p.getByRole('button', { name: 'Thử kết nối', exact: true }).click()
  await p.waitForTimeout(3000)
  const man = await p.locator('main').innerText()
  la('màn hình báo Nối được', /Nối được/.test(man), man.slice(0, 160))
  chu = await chan().innerText()
  la('CHÂN THANH BÊN đổi sang ĐÃ NỐI ngay', /đã nối/i.test(chu), chu)
  la('và không còn chữ "chưa"', !/chưa/i.test(chu), chu)
  la('kèm giờ của lần gọi', /\d{2}:\d{2}/.test(chu), chu)
  const nhac = await chan().getAttribute('title')
  la('rê chuột thấy model đã trả lời', /gpt-4o-mini/.test(nhac || ''), nhac || '')
  const xanh = await p.evaluate(() => {
    const n = [...document.querySelectorAll('span')]
      .find((e) => e.className.includes('rounded-full') && e.className.includes('emerald'))
    return !!n
  })
  la('chấm chuyển xanh', xanh)

  console.log('\n--- 3. Nhớ qua lần tải lại trang ---')
  await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(2500)
  chu = await chan().innerText()
  la('tải lại vẫn nhớ là đã nối', /đã nối/i.test(chu), chu)

  console.log('\n--- 4. Gọi hỏng thì phải đổi lại, không giữ xanh ---')
  cheDo = 'hong'
  await p.getByRole('button', { name: 'Thử kết nối', exact: true }).click()
  await p.waitForTimeout(3500)
  chu = await chan().innerText()
  la('đổi sang KHÔNG NỐI ĐƯỢC', /không nối được/i.test(chu), chu)
  const do_ = await p.evaluate(() => [...document.querySelectorAll('span')]
    .some((e) => e.className.includes('rounded-full') && e.className.includes('rose')))
  la('chấm chuyển đỏ', do_)

  console.log('\n--- 5. Bấm vào thì mở màn Máy agent ---')
  await p.goto(G + '/#/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500)
  await chan().click(); await p.waitForTimeout(1200)
  la('bấm dòng đó mở đúng màn', /may-agent/.test(p.url()), p.url())

  await b.close()
  console.log(`\nTổng: ${dau} đậu, ${hong} hỏng`)
  process.exit(hong ? 1 : 0)
})().catch((e) => { console.error(e); process.exit(1) })
