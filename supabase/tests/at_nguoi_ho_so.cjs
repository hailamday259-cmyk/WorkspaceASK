// Kiểm lệnh @ trong ô chat và trang Hồ sơ của tôi, bằng trình duyệt thật.
//
// ĐỪNG CHẠY VỚI SUPABASE THẬT: bộ này đăng nhập bằng tài khoản giả của dàn
// kiểm cục bộ và ghi thẳng vào phong_ban.truong_phong_id.
//
// Phép đáng chú ý nhất là "gõ @ rồi Enter KHÔNG gửi câu": thiếu nhánh chặn
// đó thì người dùng gõ @ xong bấm Enter là gửi nửa câu đi, và agent chạy
// một yêu cầu dở dang — hỏng âm thầm, không báo gì.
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
  sql(`update phong_ban set truong_phong_id=(select id from nguoi where email like 'ql2@%') where ma='seo'`)
  const tenTruong = sql(`select ho_ten from nguoi where email like 'ql2@%'`)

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

  // --- lệnh @
  await p.fill('textarea', 'Nhờ @')
  await p.waitForTimeout(600)
  la('gõ @ thì hiện bảng trưởng phòng', await p.locator('[data-o="bang-at"]').count(), 1)
  const dong = await p.locator('[data-o="bang-at"] button').allInnerTexts()
  la('bảng @ có tên trưởng phòng SEO',
    dong.some((d) => d.includes(tenTruong) && /SEO/i.test(d)) ? 'co' : 'khong', 'co')

  // Enter khi bảng đang mở: KHÔNG được gửi câu đi.
  await p.keyboard.press('Enter')
  await p.waitForTimeout(800)
  la('gõ @ rồi Enter KHÔNG gửi câu',
    (await p.locator('textarea').inputValue()).includes('Nhờ @') ? 'giu' : 'mat', 'giu')

  await p.locator('[data-o="bang-at"] button').first().click()
  await p.waitForTimeout(400)
  la('chọn xong thì chèn tên vào câu',
    (await p.locator('textarea').inputValue()).includes(`@${tenTruong}`) ? 'co' : 'khong', 'co')
  la('chọn xong thì đóng bảng', await p.locator('[data-o="bang-at"]').count(), 0)

  // --- trang hồ sơ
  await p.goto('http://localhost:5178/#/ho-so-toi', { waitUntil: 'networkidle' })
  await p.waitForTimeout(2500)
  const man = await p.locator('body').innerText()
  la('hồ sơ hiện đúng vai trò', /Nhân viên/.test(man) ? 'co' : 'khong', 'co')
  la('hồ sơ hiện đúng phòng ban', /Digital Marketing/.test(man) ? 'co' : 'khong', 'co')
  // Nhân viên KHÔNG được giao việc sang phòng khác: dòng đó phải gạch đi,
  // không phải biến mất — người dùng cần thấy quyền mình chưa có.
  la('hồ sơ liệt kê quyền chưa có', /Giao việc sang phòng khác/.test(man) ? 'co' : 'khong', 'co')
  la('hồ sơ KHÔNG cho tự đổi vai trò',
    await p.locator('select, input[name*="vai"]').count(), 0)

  // --- quản lý: gọi @trưởng phòng SEO thì ô chọn phòng phải tự về SEO.
  // Gọi tên trưởng phòng SEO nghĩa là giao cho phòng SEO; bắt người dùng
  // nói lại điều đó ở ô chọn phòng là thừa, và quên nói là giao nhầm phòng.
  await p.evaluate(() => localStorage.clear())
  await vao('ql@ask.vn')
  await p.fill('textarea', 'Nhờ @')
  await p.waitForTimeout(600)
  await p.locator('[data-o="bang-at"] button').first().click()
  await p.waitForTimeout(400)
  la('quản lý gọi @ thì ô chọn phòng tự về phòng đó',
    await p.locator('[data-o="chon-phong"]').inputValue(), 'seo')

  await b.close()
  console.log(hong ? `\n@người và hồ sơ: ${hong} phép HỎNG` : '\n@người và hồ sơ: tất cả đậu')
  process.exit(hong ? 1 : 0)
})()
