/**
 * KHÔNG chạy với project Supabase thật. Chỉ chạy với cổng giả dưới máy.
 *
 * Kiểm: nhập skill vào kho, chọn skill ở ô chat, và tiêu chí của skill THẬT
 * SỰ đi lên model — chứ không phải chỉ hiện đẹp trên màn hình.
 */
const { chromium } = require('playwright')
const { execSync } = require('child_process')
const SQL = (q) => execSync(
  `psql -h /tmp -p 54399 -U postgres -d asktest -tAc ${JSON.stringify(q)}`,
  { encoding: 'utf8' }).trim()

const G = 'http://localhost:5178'
let dau = 0, hong = 0
const la = (t, ok, ct = '') => { if (ok) { dau++; console.log('  ĐẬU  ' + t) }
  else { hong++; console.log('  HỎNG ' + t + (ct ? ' — ' + ct : '')) } }

const CORS = { 'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, content-type, apikey, x-client-info',
  'access-control-allow-methods': 'POST, OPTIONS' }

;(async () => {
  SQL("delete from chuan_skill where ma='thu-nghiem-nhap'")
  const b = await chromium.launch({ args: ['--no-sandbox'] })
  const p = await b.newPage({ viewport: { width: 1360, height: 950 } })

  const xin = []
  await p.route('**/functions/v1/agent', async (r) => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS })
    xin.push(r.request().postDataJSON())
    await r.fulfill({ status: 200, contentType: 'application/json', headers: CORS,
      body: JSON.stringify({ tom_tat: 'Đã nhận.', ben: 'openai', mo_hinh: 'gpt-4o-mini',
        ton: { vao: 0, ra: 0 }, y_dinh: [] }) })
  })

  await p.goto(G + '/#/', { waitUntil: 'networkidle' })
  await p.fill('input[type=email]', 'qt@ask.vn')
  await p.fill('input[type=password]', '123456')
  await p.click('button[type=submit]'); await p.waitForTimeout(2500)

  console.log('\n--- 1. Nhập skill ở Kho skill ---')
  await p.goto(G + '/#/kho-skill', { waitUntil: 'networkidle' })
  await p.waitForTimeout(1800)
  la('có nút + Nhập skill', await p.getByRole('button', { name: '+ Nhập skill' }).count() > 0)
  await p.getByRole('button', { name: '+ Nhập skill' }).click()
  await p.waitForTimeout(600)
  await p.locator('textarea').first().fill(
    '---\nten: Skill thu nghiem nhap\nma: thu-nghiem-nhap\nagent: technical-seo\n---\n\n' +
    '## Tieu chi bat buoc\nMoi bai phai co muc Ket luan o cuoi.')
  await p.waitForTimeout(800)
  const xemTruoc = await p.locator('section[aria-label="Nhập skill"]').innerText()
  la('xem trước đọc đúng tên', /Skill thu nghiem nhap/.test(xemTruoc), xemTruoc.slice(0,200))
  la('xem trước đọc đúng mã', /thu-nghiem-nhap/.test(xemTruoc))
  la('xem trước đọc đúng agent', /technical-seo/.test(xemTruoc))
  await p.getByRole('button', { name: /^Lưu skill$/ }).click()
  await p.waitForTimeout(2000)
  la('skill đã vào CSDL',
     SQL("select count(*) from chuan_skill where ma='thu-nghiem-nhap'") === '1')
  la('nội dung lưu đúng', /Ket luan/.test(
     SQL("select noi_dung from chuan_skill where ma='thu-nghiem-nhap'")))

  console.log('\n--- 2. Kho skill tự hiện skill mới, không tải lại ---')
  await p.waitForTimeout(1500)
  la('skill mới xuất hiện trong danh sách',
     /thu-nghiem-nhap/.test(await p.locator('main').innerText()))

  console.log('\n--- 3. Chọn skill ở ô chat ---')
  await p.goto(G + '/#/', { waitUntil: 'networkidle' })
  await p.waitForTimeout(1500)
  await p.getByRole('button', { name: '+ Skill' }).click()
  await p.waitForTimeout(1200)
  const bang = await p.locator('main').innerText()
  la('bảng chọn liệt kê skill vừa nhập', /Skill thu nghiem nhap/.test(bang), bang.slice(0,300))
  // Chọn ĐÚNG skill vừa nhập, không phải cái đầu danh sách — kho còn 12
  // skill nghề khác, bấm bừa thì kiểm vẫn xanh mà không chứng minh được gì.
  await p.locator('label', { hasText: 'thu-nghiem-nhap' }).locator('input[type=checkbox]').check()
  await p.waitForTimeout(400)
  la('nút đổi thành Skill (1)', await p.getByRole('button', { name: /^Skill \(1\)$/ }).count() > 0)

  console.log('\n--- 4. Tiêu chí ĐI LÊN model ---')
  await p.locator('textarea').first().fill('Viet 1 bai cho du an')
  await p.getByRole('button', { name: 'Gửi', exact: true }).click()
  await p.waitForTimeout(3000)
  const cau = JSON.stringify(xin[0] ?? {})
  la('có câu gửi lên model', xin.length > 0)
  la('NỘI DUNG skill nằm trong câu gửi đi', /Ket luan/.test(cau), cau.slice(0, 300))
  la('nói rõ đây là TIÊU CHÍ BẮT BUỘC', /TI\\u00caU CH\\u00cd B\\u1eaeT BU\\u1ed8C|TIÊU CHÍ BẮT BUỘC/.test(cau))
  la('vẫn giữ câu gốc của người dùng', /Viet 1 bai cho du an/.test(cau))
  la('câu của người dùng nằm SAU tiêu chí',
     cau.indexOf('Ket luan') < cau.indexOf('Viet 1 bai cho du an'))
  la('khung chat ghi rõ đang theo skill nào',
     /Theo skill/.test(await p.locator('main').innerText()))

  console.log('\n--- 5. Việc tạo ra mang mã skill, để AI chạy và Kaizen soi ---')
  SQL("delete from viec where ten like 'Viet bai theo skill%'")
  const DA = SQL("select id from du_an where ma='ASKGRO'")
  xin.length = 0
  await p.unroute('**/functions/v1/agent')
  await p.route('**/functions/v1/agent', async (r) => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS })
    xin.push(r.request().postDataJSON())
    await r.fulfill({ status: 200, contentType: 'application/json', headers: CORS,
      body: JSON.stringify({ tom_tat: 'Tạo 1 việc.', ben: 'openai', mo_hinh: 'gpt-4o-mini',
        ton: { vao: 0, ra: 0 },
        y_dinh: [{ loai: 'tao_viec', ten: 'Viet bai theo skill', so_luong: 1,
          du_an: 'SEO tổng thể 2026', nguoi: null, han: '2027-01-08', som_nhat: null,
          gio_uoc: 3, uu_tien: 3, tu_ngay: null, den_ngay: null,
          ly_do: null, ten_mien: null }] }) })
  })
  void DA
  // Tải lại hẳn trang để bắt đầu từ trạng thái sạch: đi bằng hash từ '#/'
  // sang '#/' không nạp lại, nên skill chọn ở bước trước vẫn còn và nút đã
  // đổi tên thành "Skill (1)".
  await p.goto(G + '/#/', { waitUntil: 'networkidle' })
  await p.reload({ waitUntil: 'networkidle' })
  await p.waitForTimeout(2500)
  await p.getByRole('button', { name: '+ Skill' }).click()
  await p.waitForTimeout(1200)
  await p.locator('label', { hasText: 'thu-nghiem-nhap' }).locator('input[type=checkbox]').check()
  await p.locator('textarea').first().fill('Viet 1 bai cho du an SEO tong the 2026')
  await p.getByRole('button', { name: 'Gửi', exact: true }).click()
  await p.waitForTimeout(2500)
  await p.getByRole('button', { name: 'Xác nhận và gửi duyệt', exact: true }).click()
  await p.waitForTimeout(3000)
  const ma = SQL("select coalesce(chuan_ma,'(trống)') from viec where ten like 'Viet bai theo skill%'")
  la('việc tạo ra MANG mã skill đã chọn', ma === 'thu-nghiem-nhap', ma)

  SQL("delete from viec where ten like 'Viet bai theo skill%'")
  SQL("delete from chuan_skill where ma='thu-nghiem-nhap'")
  await b.close()
  console.log(`\nTổng: ${dau} đậu, ${hong} hỏng`)
  process.exit(hong ? 1 : 0)
})().catch((e) => { console.error(e); process.exit(1) })
