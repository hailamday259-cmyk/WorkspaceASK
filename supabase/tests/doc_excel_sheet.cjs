/**
 * KHÔNG chạy với project Supabase thật. Chỉ chạy với cổng giả dưới máy.
 *
 * Dựng đúng cảnh người dùng gặp: sổ Excel nhiều sheet, sheet cần dùng nằm
 * CUỐI sổ, tổng nội dung vượt hạn mức gửi. Bản cũ cắt ở ký tự thứ 60.000
 * nên sheet cuối mất sạch, và model trả lời "không có trong tệp được gửi".
 *
 * Bộ kiểm soi thẳng phần thân gửi tới hàm agent, chứ không soi câu trả lời
 * của model — câu trả lời là thứ model nói, thân gửi mới là thứ nó thấy.
 */
const { chromium } = require('playwright')

const G = 'http://localhost:5178'
const SO = '/tmp/claude-0/s/042265866766/scratchpad/bao-cao-thu-nghiem.xlsx'
let dau = 0, hong = 0
const la = (t, ok, ct = '') => { if (ok) { dau++; console.log('  ĐẬU  ' + t) }
  else { hong++; console.log('  HỎNG ' + t + (ct ? ' — ' + ct : '')) } }

const CORS = { 'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, content-type, apikey, x-client-info',
  'access-control-allow-methods': 'POST, OPTIONS' }

;(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] })
  const p = await b.newPage({ viewport: { width: 1360, height: 1000 } })

  let than = null
  await p.route('**/functions/v1/agent', async (r) => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS })
    const t = r.request().postDataJSON() || {}
    if (t.liet_ke_model) return r.fulfill({ status: 200, contentType: 'application/json',
      headers: CORS, body: JSON.stringify({ ben: 'openai', data: [] }) })
    than = t.cau || ''
    await r.fulfill({ status: 200, contentType: 'application/json', headers: CORS,
      body: JSON.stringify({ tom_tat: 'Đã đọc.', ben: 'openai', mo_hinh: 'gpt-4o-mini',
        ton: { vao: 0, ra: 0 }, y_dinh: [] }) })
  })

  await p.goto(G + '/#/', { waitUntil: 'networkidle' })
  await p.fill('input[type=email]', 'qt@ask.vn')
  await p.fill('input[type=password]', '123456')
  await p.click('button[type=submit]'); await p.waitForTimeout(2200)
  // Ô đính kèm nằm ở TRANG CHỦ. Tab Chat nay chỉ là nhật ký hoạt động.
  await p.goto(G + '/#/', { waitUntil: 'networkidle' })
  await p.waitForTimeout(2500)

  console.log('\n--- 1. Đính kèm sổ Excel 3 sheet, hỏi theo sheet cuối ---')
  await p.locator("input[type=file]").first().setInputFiles(SO, { force: true })
  await p.waitForTimeout(2500)
  // GÕ ĐÚNG NHƯ NGƯỜI DÙNG: "T1/2027" có dấu gạch chéo. Trong sổ sheet
  // mang tên "T1.2027", vì Excel không cho dấu / trong tên sheet.
  await p.locator('textarea').first().fill(
    'Soạn công việc theo sheet Công việc tuần T1/2027 trong tệp đính kèm')
  // Xem tên sheet TRƯỚC khi gửi: gửi xong thì thẻ tệp được dọn đi.
  const truoc = await p.locator('main').innerText()
  la('khung chat khoe TÊN THẬT của các sheet, để người dùng gõ đúng tên',
     /3 sheet:/.test(truoc) && /Cong viec tuan T1\.2027/.test(truoc),
     (truoc.match(/\d+ sheet:[^\n]*/) || ['(không thấy)'])[0])

  await p.getByRole('button', { name: 'Gửi', exact: true }).click()
  await p.waitForTimeout(3000)

  la('câu có tới được hàm agent', !!than, String(than))
  la('sổ được đọc thành sheet, không phải từ chối Excel',
     /### SHEET:/.test(than || ''), (than || '').slice(0, 200))
  la('SHEET NGƯỜI DÙNG NHẮC TÊN có trong phần gửi, DÙ GÕ SAI DẤU PHÂN CÁCH',
     /### SHEET: Cong viec tuan T1\.2027/.test(than || ''))
  la('nội dung thật của sheet đó được gửi, không chỉ cái tên',
     /Lên kế hoạch Offpage/.test(than || ''))
  la('nói rõ sheet nào CHƯA gửi, không bỏ lặng lẽ',
     /CHƯA GỬI \d+ SHEET/.test(than || ''),
     ((than || '').match(/### \(CHƯA GỬI[^)]*/) || ['(không có)'])[0].slice(0, 160))
  la('vẫn nêu đủ tên mọi sheet của sổ ở phần đầu',
     /Tong quan/.test(than || '') && /Bang tu khoa/.test(than || ''))
  la('không vượt hạn mức 60.000 ký tự của khối tệp',
     (than || '').length < 70000, String((than || '').length))

  console.log('\n--- 2. Người dùng cũng được báo, không chỉ model ---')
  const man = await p.locator('main').innerText()
  la('khung chat nói rõ chưa gửi được sheet nào',
     /chưa gửi được \d+ sheet/i.test(man), man.slice(0, 400))
  la('nêu đích danh sheet bị bỏ', /Tong quan|Bang tu khoa/.test(man))

  await b.close()
  console.log(`\nTổng: ${dau} đậu, ${hong} hỏng`)
  process.exit(hong ? 1 : 0)
})().catch((e) => { console.error(e); process.exit(1) })
