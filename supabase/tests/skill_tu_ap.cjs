/**
 * KHÔNG chạy với project Supabase thật. Chỉ chạy với cổng giả dưới máy.
 *
 * Người dùng dặn: nhận yêu cầu từ chat thì tự để model đọc skill mặc định
 * của tác vụ. Bộ kiểm soi hai thứ: nội dung skill có THẬT SỰ nằm trong thân
 * gửi tới model không, và việc tạo ra có mang chuan_ma để giao được cho AI
 * không — bản cũ chỉ gắn chuan_ma khi có đúng một skill, nên hai skill là
 * khoá sạch.
 */
const { chromium } = require('playwright')
const { execSync } = require('child_process')
const SQL = (q) => execSync(
  `psql -h /tmp -p 54399 -U postgres -d asktest -tAc ${JSON.stringify(q)}`,
  { encoding: 'utf8' }).trim()

const G = 'http://localhost:5178'
const SO = '/tmp/claude-0/s/042265866766/scratchpad/bao-cao-thu-nghiem.xlsx'
let dau = 0, hong = 0
const la = (t, ok, ct = '') => { if (ok) { dau++; console.log('  ĐẬU  ' + t) }
  else { hong++; console.log('  HỎNG ' + t + (ct ? ' — ' + ct : '')) } }

const CORS = { 'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, content-type, apikey, x-client-info',
  'access-control-allow-methods': 'POST, OPTIONS' }

const DON = () => {
  SQL("delete from viec where ten like 'TUAP %'")
  SQL("delete from du_an where ma = 'TUAPTHU'")
}

;(async () => {
  DON()
  const b = await chromium.launch({ args: ['--no-sandbox'] })
  const p = await b.newPage({ viewport: { width: 1360, height: 1050 } })

  let than = null
  await p.route('**/functions/v1/agent', async (r) => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS })
    const t = r.request().postDataJSON() || {}
    if (t.liet_ke_model) return r.fulfill({ status: 200, contentType: 'application/json',
      headers: CORS, body: JSON.stringify({ ben: 'openai', data: [] }) })
    than = t.cau || ''
    await r.fulfill({ status: 200, contentType: 'application/json', headers: CORS,
      body: JSON.stringify({ tom_tat: 'Tạo 2 việc.', ben: 'openai', mo_hinh: 'gpt-4o-mini',
        ton: { vao: 0, ra: 0 }, y_dinh: [1, 2].map((i) => ({
          loai: 'tao_viec', ten: `TUAP viec ${i}`, so_luong: 1, du_an: 'Tu Ap Thu',
          nguoi: null, han: null, som_nhat: null, gio_uoc: 2, uu_tien: 3,
          tu_ngay: null, den_ngay: null, ly_do: null, ten_mien: null })) }) })
  })

  await p.goto(G + '/#/', { waitUntil: 'networkidle' })
  await p.fill('input[type=email]', 'qt@ask.vn')
  await p.fill('input[type=password]', '123456')
  await p.click('button[type=submit]'); await p.waitForTimeout(2500)

  console.log('\n--- 1. KHÔNG chọn skill, chỉ gõ câu lên lịch ---')
  la('nút vẫn ở trạng thái chưa chọn skill nào',
     await p.getByRole('button', { name: '+ Skill', exact: true }).isVisible())
  await p.locator('textarea').first().fill(
    'Soạn lịch công việc tuần đầu tháng 1 cho dự án Tu Ap Thu')
  await p.getByRole('button', { name: 'Gửi', exact: true }).click()
  await p.waitForTimeout(3200)

  la('nội dung skill lập lịch CÓ trong thân gửi tới model',
     /TIÊU CHÍ BẮT BUỘC/.test(than || '') && /Thứ tự ưu tiên/.test(than || ''),
     (than || '').slice(0, 160))
  la('skill đứng TRƯỚC câu hỏi của người dùng',
     (than || '').indexOf('TIÊU CHÍ BẮT BUỘC') < (than || '').indexOf('Soạn lịch công việc'))
  let man = await p.locator('main').innerText()
  la('khung chat NÓI RÕ là tự dùng skill, không áp lặng lẽ',
     /Tự dùng skill/.test(man), man.slice(0, 300))
  la('nêu cả lý do vì sao chọn skill đó', /yêu cầu lên lịch/.test(man))

  console.log('\n--- 2. Việc tạo ra phải mang chuan_ma để giao được cho AI ---')
  await p.getByRole('button', { name: 'Xác nhận và gửi duyệt', exact: true }).click()
  await p.waitForTimeout(3500)
  la('tạo đủ 2 việc', SQL("select count(*) from viec where ten like 'TUAP %'") === '2')
  la('việc mang đúng chuan_ma của skill lập lịch',
     SQL("select distinct chuan_ma from viec where ten like 'TUAP %'") === 'lap_lich_tu_ke_hoach',
     SQL("select distinct chuan_ma from viec where ten like 'TUAP %'"))

  console.log('\n--- 3. Có tệp bảng thì áp CẢ skill đọc bảng ---')
  await p.reload(); await p.waitForTimeout(2500)
  than = null
  await p.locator('input[type=file]').first().setInputFiles(SO)
  await p.waitForTimeout(2500)
  await p.locator('textarea').first().fill('Soạn lịch công việc theo sheet trong tệp')
  await p.getByRole('button', { name: 'Gửi', exact: true }).click()
  await p.waitForTimeout(3500)
  la('thân gửi có tiêu chí ĐỌC BẢNG', /Hai lý do khác hẳn nhau/.test(than || ''))
  la('thân gửi có cả tiêu chí LẬP LỊCH', /Thứ tự ưu tiên/.test(than || ''))
  man = await p.locator('main').innerText()
  la('khung chat nêu cả hai skill', /Đọc bảng/.test(man) && /Lập lịch/.test(man), man.slice(0, 400))

  console.log('\n--- 4. Câu vu vơ thì KHÔNG áp skill nào ---')
  await p.reload(); await p.waitForTimeout(2500)
  than = null
  await p.locator('textarea').first().fill('hôm nay có gì mới không')
  await p.getByRole('button', { name: 'Gửi', exact: true }).click()
  await p.waitForTimeout(3000)
  la('không nhét tiêu chí vào câu chẳng liên quan',
     !/TIÊU CHÍ BẮT BUỘC/.test(than || ''), (than || '').slice(0, 120))
  la('cũng không khoe là đã tự dùng skill',
     !/Tự dùng skill/.test(await p.locator('main').innerText()))

  DON()
  await b.close()
  console.log(`\nTổng: ${dau} đậu, ${hong} hỏng`)
  process.exit(hong ? 1 : 0)
})().catch((e) => { console.error(e); DON(); process.exit(1) })
