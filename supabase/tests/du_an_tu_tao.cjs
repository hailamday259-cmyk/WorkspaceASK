/**
 * KHÔNG chạy với project Supabase thật. Chỉ chạy với cổng giả dưới máy.
 *
 * Kiểm: nhắc dự án chưa có trong câu chat thì AI ĐỀ XUẤT TẠO, duyệt một lần
 * là có cả dự án lẫn việc, và việc gắn đúng dự án vừa tạo.
 *
 * Tên dự án trong bộ kiểm là tên GIẢ, không phải khách thật.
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
  SQL("delete from viec where ten like 'Audit thu nghiem%' or ten like 'Viet bai thu nghiem%'")
  SQL("delete from du_an where ma in ('THUNGHIEMX','THUNGHIEMY')")
}

;(async () => {
  DON()
  const b = await chromium.launch({ args: ['--no-sandbox'] })
  const p = await b.newPage({ viewport: { width: 1360, height: 1000 } })

  // Model trả về hai dự án CHƯA CÓ, mỗi dự án nhắc nhiều lần — đúng kiểu câu
  // markdown dài mà người dùng dán vào.
  const y = (ten, duAn) => ({ loai: 'tao_viec', ten, so_luong: 1, du_an: duAn,
    nguoi: null, han: '2027-02-05', som_nhat: null, gio_uoc: 2, uu_tien: 3,
    tu_ngay: null, den_ngay: null, ly_do: null, ten_mien: null })

  await p.route('**/functions/v1/agent', async (r) => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS })
    const t = r.request().postDataJSON() || {}
    if (t.liet_ke_model) return r.fulfill({ status: 200, contentType: 'application/json',
      headers: CORS, body: JSON.stringify({ ben: 'openai', data: [] }) })
    await r.fulfill({ status: 200, contentType: 'application/json', headers: CORS,
      body: JSON.stringify({ tom_tat: 'Tạo việc cho 2 dự án.', ben: 'openai',
        mo_hinh: 'gpt-4o-mini', ton: { vao: 0, ra: 0 }, y_dinh: [
          y('Audit thu nghiem', 'Thu Nghiem X'),
          y('Viet bai thu nghiem', 'Thu Nghiem X'),
          y('Audit thu nghiem', 'Thu Nghiem Y'),
          y('Viet bai thu nghiem', 'thu nghiem x'),
        ] }) })
  })

  await p.goto(G + '/#/', { waitUntil: 'networkidle' })
  await p.fill('input[type=email]', 'qt@ask.vn')
  await p.fill('input[type=password]', '123456')
  await p.click('button[type=submit]'); await p.waitForTimeout(2500)

  console.log('\n--- 1. Đề xuất tạo dự án, không chặn lại ---')
  await p.locator('textarea').first().fill('Tao viec SEO cho Thu Nghiem X va Thu Nghiem Y')
  await p.getByRole('button', { name: 'Gửi', exact: true }).click()
  await p.waitForTimeout(3000)
  const man = await p.locator('main').innerText()
  la('KHÔNG còn báo "Không tìm thấy dự án"', !/Không tìm thấy dự án/.test(man), man.slice(0, 300))
  la('hiện khối "Dự án chưa có, sẽ tạo mới"', /Dự án chưa có, sẽ tạo mới/.test(man), man.slice(0, 400))
  la('đếm đúng 2 dự án, không đếm trùng', /sẽ tạo mới \(2\)/.test(man), man.slice(0, 400))
  la('có tên dự án thứ nhất', /Thu Nghiem X/.test(man))
  la('có tên dự án thứ hai', /Thu Nghiem Y/.test(man))
  la('hiện mã đề xuất', /THUNGHIEMX/.test(man), man.slice(0, 500))
  la('nói rõ chưa gắn khách hàng', /chưa gắn khách hàng/.test(man))
  la('vẫn liệt kê việc sẽ tạo', /Việc sẽ tạo \(4\)/.test(man), man.slice(0, 600))
  la('CHƯA ghi gì vào CSDL trước khi duyệt',
     SQL("select count(*) from du_an where ma like 'THUNGHIEM%'") === '0')

  console.log('\n--- 2. Duyệt một lần: tạo cả dự án lẫn việc ---')
  await p.getByRole('button', { name: 'Xác nhận và gửi duyệt', exact: true }).click()
  await p.waitForTimeout(3500)
  la('tạo đúng 2 dự án', SQL("select count(*) from du_an where ma like 'THUNGHIEM%'") === '2',
     SQL("select count(*) from du_an where ma like 'THUNGHIEM%'"))
  la('mã không trùng nhau',
     SQL("select count(distinct ma) from du_an where ma like 'THUNGHIEM%'") === '2')
  la('dự án mới đang chạy', SQL("select bool_and(dang_chay) from du_an where ma like 'THUNGHIEM%'") === 't')

  const soViec = SQL("select count(*) from viec where ten like 'Audit thu nghiem%' or ten like 'Viet bai thu nghiem%'")
  la('tạo đủ 4 việc', soViec === '4', soViec)
  la('KHÔNG có việc mồ côi, việc nào cũng gắn dự án',
     SQL("select count(*) from viec where (ten like 'Audit thu nghiem%' or ten like 'Viet bai thu nghiem%') and du_an_id is null") === '0')
  const x = SQL("select count(*) from viec v join du_an d on d.id=v.du_an_id where d.ma='THUNGHIEMX' and (v.ten like 'Audit thu nghiem%' or v.ten like 'Viet bai thu nghiem%')")
  la('3 việc vào đúng dự án X (gồm cả lần viết thường)', x === '3', x)
  const yv = SQL("select count(*) from viec v join du_an d on d.id=v.du_an_id where d.ma='THUNGHIEMY'")
  la('1 việc vào đúng dự án Y', yv === '1', yv)

  console.log('\n--- 3. Các tab khác thấy dự án mới ---')
  await p.goto(G + '/#/du-an', { waitUntil: 'networkidle' })
  await p.waitForTimeout(2000)
  const dsDuAn = await p.locator('main').innerText()
  la('màn Danh sách dự án hiện dự án mới', /Thu Nghiem X/.test(dsDuAn), dsDuAn.slice(0, 300))
  la('và hiện cả dự án thứ hai', /Thu Nghiem Y/.test(dsDuAn))

  // Dự án mới chưa gắn khách hàng, nên màn Khách hàng KHÔNG hiện nó — đúng
  // như khối xác nhận đã nói trước. Kiểm để chắc là mình nói đúng.
  await p.goto(G + '/#/khach-hang', { waitUntil: 'networkidle' })
  await p.waitForTimeout(1800)
  la('màn Khách hàng chưa hiện (vì chưa gắn khách), đúng như đã báo trước',
     !/Thu Nghiem X/.test(await p.locator('main').innerText()))

  DON()
  await b.close()
  console.log(`\nTổng: ${dau} đậu, ${hong} hỏng`)
  process.exit(hong ? 1 : 0)
})().catch((e) => { console.error(e); DON(); process.exit(1) })
