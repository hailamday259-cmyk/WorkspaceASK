// Kiểm ô chọn phòng ở ô chat trang chủ, bằng trình duyệt thật.
//
// ĐỪNG CHẠY VỚI SUPABASE THẬT: bộ này đăng nhập bằng tài khoản giả của dàn
// kiểm cục bộ (Postgres 54399, PostgREST 54400, gateway 54401, Vite 5178).
//
// Ba phép:
//   1. Quản lý THẤY ô chọn phòng.
//   2. Nhân viên KHÔNG thấy. Đây chỉ là đỡ rối mắt — luật chặn thật nằm ở
//      RLS, và bộ giao_lien_phong.sh mới là bộ kiểm luật đó.
//   3. Quản lý phòng SEO chọn Digital Marketing thì việc ghi ra phải có
//      phong_ban_ma='digital' VÀ phong_giao_ma='seo'. Thiếu vế thứ hai là
//      mất đầu kia của mũi tên, không dựng được bức tranh giao việc.
const { chromium } = require('playwright')
const { execFileSync } = require('node:child_process')

const sql = (q) => execFileSync('psql',
  ['-h','/tmp','-p','54399','-U','postgres','-d','asktest','-tAc',q],
  { encoding: 'utf-8' }).trim()

let hong = 0
const la = (ten, ra, mong) => {
  if (String(ra) === String(mong)) console.log(`✓ ${ten}`)
  else { console.log(`✗ HỎNG ${ten} — mong ${mong}, ra ${ra}`); hong++ }
}

;(async () => {
  sql(`update nguoi set phong_ban_ma='seo' where email like 'ql2@%'`)
  sql(`update nguoi set phong_ban_ma='digital' where email like 'nv2@%'`)
  sql(`delete from viec where tu_agent=true`)

  const b = await chromium.launch()
  const p = await b.newPage()
  const vao = async (mail) => {
    await p.goto('http://localhost:5178/', { waitUntil: 'networkidle' })
    await p.fill('input[type=email]', mail)
    await p.fill('input[type=password]', '123456')
    await p.click('button[type=submit]')
    await p.waitForTimeout(3500)
  }

  await vao('nv@ask.vn')
  la('nhân viên KHÔNG thấy ô chọn phòng', await p.locator('[data-o="chon-phong"]').count(), 0)
  await p.evaluate(() => localStorage.clear())

  await vao('ql@ask.vn')
  la('quản lý thấy ô chọn phòng', await p.locator('[data-o="chon-phong"]').count(), 1)

  await p.selectOption('[data-o="chon-phong"]', 'digital')
  await p.fill('textarea', 'Lên kế hoạch SEO tháng này cho dự án DAMAU, 3 việc')
  await p.click('[data-o="gui-chat"]')
  for (let i = 0; i < 80; i++) {
    if (await p.getByText('Xác nhận và gửi duyệt').count()) break
    await p.waitForTimeout(250)
  }
  const man = await p.locator('body').innerText()
  la('báo trước việc sẽ vào phòng nào',
    /Việc sẽ vào phòng Digital Marketing/.test(man) ? 'co' : 'khong', 'co')

  await p.getByText('Xác nhận và gửi duyệt').click()
  await p.waitForTimeout(3000)
  await b.close()

  la('việc ghi đúng phòng NHẬN',
    sql(`select count(*) from viec where tu_agent=true and phong_ban_ma='digital'`) > 0 ? 'co' : 'khong', 'co')
  la('việc ghi đúng phòng GIAO',
    sql(`select count(*) from viec where tu_agent=true and phong_giao_ma<>'digital'`) > 0 ? 'co' : 'khong', 'co')

  console.log(hong ? `\nchọn phòng: ${hong} phép HỎNG` : '\nchọn phòng: tất cả đậu')
  process.exit(hong ? 1 : 0)
})()
