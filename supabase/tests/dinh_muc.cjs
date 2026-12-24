/**
 * KHÔNG chạy với project Supabase thật. Chỉ chạy với cổng giả dưới máy.
 *
 * Kiểm bảng định mức giờ có thật sự vào việc hay không.
 *
 * Trước khi nạp bảng này, MỌI việc tạo từ chat đều bị tạm tính 2 giờ, nên
 * Gantt và quỹ giờ của cả tháng đều sai. Bộ kiểm này chốt ba điều:
 *   1. tên việc khớp định mức thì lấy ĐÚNG giờ của định mức, không phải 2;
 *   2. người dùng nói rõ giờ thì giờ ấy THẮNG định mức;
 *   3. tên mập mờ, khớp hai dòng ngang nhau, thì app KHÔNG đoán bừa —
 *      quay về tạm tính. Đoán sai còn tệ hơn tạm tính, vì không ai soát lại.
 *
 * Tên dự án là tên GIẢ, không phải khách thật.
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

const DON = () => {
  SQL("delete from viec where ten like 'DM thu%'")
  SQL("delete from du_an where ma = 'THUNGHIEMDM'")
}

;(async () => {
  DON()
  const soDinhMuc = SQL('select count(*) from dinh_muc_viec')
  if (soDinhMuc === '0') {
    console.log('  HỎNG bảng dinh_muc_viec trống — chạy supabase/seed/dinh_muc_viec.sql trước')
    process.exit(1)
  }

  const b = await chromium.launch({ args: ['--no-sandbox'] })
  const p = await b.newPage({ viewport: { width: 1360, height: 1000 } })

  const y = (ten, gio) => ({ loai: 'tao_viec', ten, so_luong: 1,
    du_an: 'Thu Nghiem DM', nguoi: null, han: '2027-02-01', som_nhat: null,
    gio_uoc: gio ?? null, uu_tien: 3, tu_ngay: null, den_ngay: null,
    ly_do: null, ten_mien: null })

  await p.route('**/functions/v1/agent', async (r) => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS })
    const t = r.request().postDataJSON() || {}
    if (t.liet_ke_model) return r.fulfill({ status: 200, contentType: 'application/json',
      headers: CORS, body: JSON.stringify({ ben: 'openai', data: [] }) })
    await r.fulfill({ status: 200, contentType: 'application/json', headers: CORS,
      body: JSON.stringify({ tom_tat: 'Tạo việc.', ben: 'openai',
        mo_hinh: 'gpt-4o-mini', ton: { vao: 0, ra: 0 }, y_dinh: [
          // Khớp đúng một dòng định mức → phải lấy giờ của dòng đó.
          y('DM thu Audit technical'),            // 6 giờ
          y('DM thu Audit content'),              // 8 giờ
          y('DM thu Viết một bài chuẩn SEO'),     // 4 giờ
          y('DM thu Họp chốt kế hoạch'),          // 1 giờ
          // Người dùng nói rõ giờ → giờ này phải THẮNG định mức (6).
          y('DM thu Audit technical gap', 2.5),
          // Khớp HAI dòng ngang nhau ("Đăng bài Facebook" và "Đăng bài
          // Google Map") → không đoán, quay về tạm tính 2 giờ.
          y('DM thu Đăng bài'),
        ] }) })
  })

  await p.goto(G + '/#/', { waitUntil: 'networkidle' })
  await p.fill('input[type=email]', 'qt@ask.vn')
  await p.fill('input[type=password]', '123456')
  await p.click('button[type=submit]'); await p.waitForTimeout(2500)

  console.log('\n--- 1. Bảng định mức đã nạp ---')
  la('có đủ dòng định mức', Number(soDinhMuc) >= 50, soDinhMuc + ' dòng')
  la('mọi dòng đều có giờ dương',
     SQL('select count(*) from dinh_muc_viec where gio_uoc <= 0') === '0')
  la('không có mã trùng',
     SQL('select count(*) from (select ma from dinh_muc_viec group by ma having count(*)>1) t') === '0')

  console.log('\n--- 2. Chat tra định mức thay vì tạm tính ---')
  await p.locator('textarea').first().fill('Tao viec cho du an Thu Nghiem DM')
  await p.getByRole('button', { name: 'Gửi', exact: true }).click()
  await p.waitForTimeout(3200)
  const man = await p.locator('main').innerText()
  la('ra đủ 6 việc', /Việc sẽ tạo \(6\)/.test(man), man.slice(0, 400))
  la('KHÔNG còn mọi việc đều "tạm tính"',
     (man.match(/tạm tính/g) || []).length < 6, man.slice(0, 600))

  console.log('\n--- 3. Giờ ghi vào CSDL đúng định mức ---')
  await p.getByRole('button', { name: 'Xác nhận và gửi duyệt', exact: true }).click()
  await p.waitForTimeout(3500)
  const gio = (ten) => SQL(`select gio_uoc from viec where ten = '${ten}'`)
  la('Audit technical lấy 6 giờ, không phải 2', gio('DM thu Audit technical') === '6.00',
     gio('DM thu Audit technical'))
  la('Audit content lấy 8 giờ', gio('DM thu Audit content') === '8.00',
     gio('DM thu Audit content'))
  la('Viết một bài chuẩn SEO lấy 4 giờ', gio('DM thu Viết một bài chuẩn SEO') === '4.00',
     gio('DM thu Viết một bài chuẩn SEO'))
  la('Họp chốt kế hoạch lấy 1 giờ', gio('DM thu Họp chốt kế hoạch') === '1.00',
     gio('DM thu Họp chốt kế hoạch'))
  la('người dùng nói rõ giờ thì THẮNG định mức',
     gio('DM thu Audit technical gap') === '2.50', gio('DM thu Audit technical gap'))
  la('tên khớp hai dòng ngang nhau thì KHÔNG đoán, quay về tạm tính',
     gio('DM thu Đăng bài') === '2.00', gio('DM thu Đăng bài'))

  console.log('\n--- 4. Màn Lộ trình setup hiện bảng định mức ---')
  await p.goto(G + '/#/lo-trinh-setup', { waitUntil: 'networkidle' })
  await p.waitForTimeout(2200)
  const setup = await p.locator('main').innerText()
  la('có mục định mức giờ', /Định mức giờ cho từng loại việc/.test(setup), setup.slice(0, 300))
  la('nói rõ hậu quả khi bảng trống', /tạm tính 2 giờ/.test(setup))
  la('hiện giờ của một loại việc cụ thể', /Audit technical/.test(setup) && /6h/.test(setup))
  la('đã nạp đủ thì KHÔNG hiện khối cảnh báo thiếu',
     !/Bảng định mức giờ đang thiếu/.test(setup))

  console.log('\n--- 5. Bảng trống thì màn phải CẢNH BÁO, không im lặng ---')
  const luu = SQL("select count(*) from dinh_muc_viec")
  SQL('delete from dinh_muc_viec')
  await p.reload({ waitUntil: 'networkidle' })
  await p.waitForTimeout(2200)
  const trong = await p.locator('main').innerText()
  la('bảng trống thì hiện cảnh báo thiếu', /Bảng định mức giờ đang thiếu/.test(trong),
     trong.slice(0, 300))
  la('cảnh báo có nút nạp cho quản trị', /Nạp \d+ định mức/.test(trong))

  console.log('\n--- 6. Bấm nút nạp thì ghi thật vào CSDL ---')
  await p.getByRole('button', { name: /^Nạp \d+ định mức$/ }).click()
  await p.waitForTimeout(25000)
  const sauNap = SQL('select count(*) from dinh_muc_viec')
  la('nút nạp ghi đủ định mức vào CSDL', sauNap === luu, `${sauNap} / cần ${luu}`)
  la('giờ nạp vào đúng, không phải mặc định',
     SQL("select gio_uoc from dinh_muc_viec where ma='kt_audit_crawl'") === '6.00')

  DON()
  await b.close()
  console.log(`\nTổng: ${dau} đậu, ${hong} hỏng`)
  process.exit(hong ? 1 : 0)
})().catch((e) => { console.error(e); DON(); process.exit(1) })
