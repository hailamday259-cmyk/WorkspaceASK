/**
 * KHÔNG chạy với project Supabase thật. Chỉ chạy với cổng giả dưới máy.
 *
 * Kiểm ba việc người dùng vừa yêu cầu:
 *   1. Chat THẬT nằm ở Trang chủ, có nút đính kèm ngay tại đó.
 *   2. Đính kèm .xlsx thì ĐỌC ĐƯỢC, không còn bảo "lưu lại dạng .csv".
 *   3. Tab Chat nay là nhật ký hoạt động, không phải ô chat nữa.
 */
const { chromium } = require('playwright')
const XLSX = require('/home/user/WorkspaceASK/node_modules/xlsx')
const fs = require('fs')

const G = 'http://localhost:5178'
let dau = 0, hong = 0
const la = (t, ok, ct = '') => { if (ok) { dau++; console.log('  ĐẬU  ' + t) }
  else { hong++; console.log('  HỎNG ' + t + (ct ? ' — ' + ct : '')) } }

async function vao(p) {
  await p.goto(G + '/#/', { waitUntil: 'networkidle' })
  if (await p.locator('input[type=email]').count()) {
    await p.fill('input[type=email]', 'ql@ask.vn')
    await p.fill('input[type=password]', '123456')
    await p.click('button[type=submit]')
    await p.waitForTimeout(2500)
  }
}

;(async () => {
  // Dựng sổ Excel thật, nhiều sheet — đúng kiểu báo cáo SEO của công ty.
  const so = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(so, XLSX.utils.aoa_to_sheet(
    [['Tuan', 'Cong viec'], ['Tuan 1', 'Audit technical'], ['Tuan 2', 'Viet 4 bai']]), 'Timeline')
  XLSX.utils.book_append_sheet(so, XLSX.utils.aoa_to_sheet(
    [['Tu khoa', 'Hang'], ['san go', 7]]), 'Tu khoa')
  const tep = '/tmp/claude-0/s/042265866766/scratchpad/bao_cao.xlsx'
  XLSX.writeFile(so, tep)

  const b = await chromium.launch({ args: ['--no-sandbox'] })
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } })
  await vao(p)

  console.log('\n--- 1. Chat thật ở Trang chủ ---')
  const oChat = p.locator('textarea').first()
  la('Trang chủ có ô nhập chat', await oChat.count() > 0)
  la('Trang chủ có nút + Tệp', await p.locator('button:text-is("+ Tệp")').count() > 0)
  la('Trang chủ có nút + Google Drive', await p.locator('button:text-is("+ Google Drive")').count() > 0)
  la('KHÔNG còn ô soạn giả của bản mẫu',
     !(await p.getByText('Agent tự chọn theo nội dung').count()))

  console.log('\n--- 2. Đính kèm .xlsx ---')
  await p.setInputFiles('input[type=file]', tep)
  await p.waitForTimeout(1500)
  const than = await p.locator('main').innerText()
  la('KHÔNG còn câu "Excel chưa đọc được"', !/Excel chưa đọc được/.test(than), than.slice(0, 200))
  la('Hiện tên tệp đã nhận', /bao_cao\.xlsx/.test(than), than.slice(0, 200))

  // Gửi câu hỏi, rồi soi đúng thứ đi lên model.
  const xin = []
  await p.route('**/functions/v1/agent', async (r) => {
    xin.push(r.request().postDataJSON()); await r.continue()
  })
  await oChat.fill('Soan cong viec theo timeline trong tep dinh kem')
  await p.getByRole("button", { name: "Gửi", exact: true }).click()
  await p.waitForTimeout(3000)

  la('Câu đã gửi tới hàm agent', xin.length > 0)
  const cau = JSON.stringify(xin[0] ?? {})
  la('Nội dung Excel ĐI KÈM lên model', /Audit technical/.test(cau), cau.slice(0, 300))
  la('Đọc cả sheet thứ hai', /san go/.test(cau))
  la('Có nhãn tên sheet', /Timeline/.test(cau))

  console.log('\n--- 2b. Dán link Drive THẲNG vào câu ---')
  // Trước đây app chỉ đọc link khi bấm nút "+ Google Drive". Người dùng dán
  // link vào câu, câu đi thẳng lên model, model đáp "không đọc được link" —
  // đúng với model, nhưng người đọc tưởng app hỏng.
  let goiDrive = 0
  await p.route('**/functions/v1/doc-drive', async (r) => {
    goiDrive++
    // qua_robot: true là hình dạng THẬT mà doc-drive trả về cho một link
    // Trang tính đọc bằng tài khoản robot — chữ đã được máy chủ bóc sẵn.
    // Thiếu cờ này thì app coi đây là sổ xlsx nhị phân, giải mã hỏng, và
    // DỪNG trước khi gọi model: mock cũ viết từ thời link sheet còn trả CSV.
    await r.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ qua_robot: true, ten: 'So thu nghiem',
        chu: 'Tuan 1: Audit ky thuat\nTuan 2: Viet 4 bai', dai: 40 }) })
  })
  xin.length = 0
  await p.goto(G + '/#/', { waitUntil: 'networkidle' })
  await p.waitForTimeout(1200)
  const o2 = p.locator('textarea').first()
  await o2.fill('Soan viec theo timeline trong link https://docs.google.com/spreadsheets/d/1ThuNghiemGiaKhongPhaiTaiLieuThat01/edit?gid=1#gid=1')
  await p.getByRole("button", { name: "Gửi", exact: true }).click()
  await p.waitForTimeout(3500)
  la('App TỰ gọi doc-drive cho link dán trong câu', goiDrive === 1, 'gọi ' + goiDrive + ' lần')
  const c2 = JSON.stringify(xin[0] ?? {})
  la('Nội dung tài liệu ĐI KÈM lên model ngay lượt đó',
     /Audit ky thuat/.test(c2), c2.slice(0, 300))
  la('Model KHÔNG còn phải trả lời "không đọc được link"',
     !/không đọc được link/i.test(await p.locator('main').innerText()))

  console.log('\n--- 3. Tab Chat = nhật ký ---')
  await p.goto(G + '/#/chat', { waitUntil: 'networkidle' })
  await p.waitForTimeout(2000)
  const nk = await p.locator('main').innerText()
  la('Tiêu đề là Nhật ký hoạt động', /Nhật ký hoạt động/.test(nk), nk.slice(0, 200))
  la('Chỉ dẫn người dùng về Trang chủ để chat', /Trang chủ/.test(nk))
  la('KHÔNG còn ô nhập chat ở tab này', (await p.locator('textarea').count()) === 0)

  console.log('\n--- 4. Nền tối, màn hẹp ---')
  await p.setViewportSize({ width: 390, height: 844 })
  await p.emulateMedia({ colorScheme: 'dark' })
  await p.goto(G + '/#/', { waitUntil: 'networkidle' })
  await p.waitForTimeout(1500)
  const tran = await p.evaluate(() =>
    Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth))
  la('Không tràn ngang ở 390px', tran === 0, tran + 'px')

  await b.close()
  console.log(`\nTổng: ${dau} đậu, ${hong} hỏng`)
  process.exit(hong ? 1 : 0)
})().catch((e) => { console.error(e); process.exit(1) })
