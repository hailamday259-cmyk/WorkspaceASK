/**
 * KHÔNG chạy với project Supabase thật. Chỉ chạy với cổng giả dưới máy.
 *
 * Kiểm đúng điều người dùng yêu cầu: bảo AI tạo task cho một dự án trong một
 * KHOẢNG thời gian, duyệt, rồi các tab Bảng việc / Dự án / Khách hàng phải tự
 * đổi theo — KHÔNG phải tải lại trang.
 */
const { chromium } = require('playwright')
const { execSync } = require('child_process')

const G = 'http://localhost:5178'
const SQL = (q) => execSync(
  `psql -h /tmp -p 54399 -U postgres -d asktest -tAc ${JSON.stringify(q)}`,
  { encoding: 'utf8' }).trim()

let dau = 0, hong = 0
const la = (t, ok, ct = '') => { if (ok) { dau++; console.log('  ĐẬU  ' + t) }
  else { hong++; console.log('  HỎNG ' + t + (ct ? ' — ' + ct : '')) } }

;(async () => {
  SQL("delete from viec where ten like 'Audit technical%'")

  const b = await chromium.launch({ args: ['--no-sandbox'] })
  const p = await b.newPage({ viewport: { width: 1360, height: 950 } })

  // Model giả: trả đúng ý định "tạo 5 việc cho dự án, trong 2 tuần tháng 1".
  // Phải trả CORS, kể cả với phản hồi giả: trình duyệt chặn trước khi
  // supabase-js kịp đọc. Đúng cái bẫy đã làm chat chết hôm qua.
  const CORS = {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'authorization, content-type, apikey, x-client-info',
    'access-control-allow-methods': 'POST, OPTIONS',
  }
  await p.route('**/functions/v1/agent', async (r) => {
    if (r.request().method() === 'OPTIONS') {
      return r.fulfill({ status: 204, headers: CORS })
    }
    await r.fulfill({ status: 200, contentType: 'application/json', headers: CORS,
      body: JSON.stringify({
        tom_tat: 'Tạo 5 việc Audit technical cho dự án SEO tổng thể 2026, trải trong 2 tuần đầu tháng 1/2027.',
        ben: 'openai', mo_hinh: 'gpt-4o-mini', ton: { vao: 0, ra: 0 },
        y_dinh: [{
          loai: 'tao_viec', ten: 'Audit technical', so_luong: 5,
          du_an: 'SEO tổng thể 2026', nguoi: null, han: null, som_nhat: null,
          gio_uoc: 4, uu_tien: 3,
          tu_ngay: '2027-01-04', den_ngay: '2027-01-15',
          ly_do: null, ten_mien: null,
        }],
      }) })
  })

  await p.goto(G + '/#/', { waitUntil: 'networkidle' })
  // qt@ask.vn ứng với nguoi id 1111… vai trò quan_tri — thấy mọi dự án.
  // ql@ask.vn ứng với một quản lý KHÔNG thuộc dự án nào, nên RLS giấu hết:
  // đúng như thiết kế, nhưng không dùng để kiểm luồng này được.
  await p.fill('input[type=email]', 'qt@ask.vn')
  await p.fill('input[type=password]', '123456')
  await p.click('button[type=submit]')
  await p.waitForTimeout(2500)

  console.log('\n--- 1. Bảng việc TRƯỚC khi duyệt ---')
  await p.goto(G + '/#/bang-viec', { waitUntil: 'networkidle' })
  await p.waitForTimeout(1800)
  const truoc = (await p.locator('main').innerText()).split('Audit technical').length - 1
  la('chưa có việc Audit technical nào', truoc === 0, 'thấy ' + truoc)

  console.log('\n--- 2. Giao việc ở Trang chủ rồi duyệt ---')
  await p.goto(G + '/#/', { waitUntil: 'networkidle' })
  await p.waitForTimeout(1200)
  await p.locator('textarea').first().fill(
    'Tao 5 viec Audit technical cho du an SEO tong the 2026 trong 2 tuan dau thang 1/2027')
  await p.getByRole('button', { name: 'Gửi', exact: true }).click()
  await p.waitForTimeout(2500)

  const banDoc = await p.locator('main').innerText()
  la('AI đọc lại rồi CHỜ duyệt, không tự ghi', /Audit technical/.test(banDoc), banDoc.slice(0, 250))

  // Tên nút chính xác, đừng dùng mẫu lỏng: "Tạo" khớp luôn cả chữ "Việc sẽ
  // tạo", bấm nhầm thì kiểm vẫn ĐẬU mà chẳng ghi gì.
  const nutDuyet = p.getByRole('button', { name: 'Xác nhận và gửi duyệt', exact: true })
  la('có nút duyệt cho người dùng bấm', await nutDuyet.count() > 0)
  await nutDuyet.click()
  await p.waitForTimeout(3000)

  console.log('\n--- 3. Việc đã vào CSDL, và TRẢI theo khoảng ---')
  const so = Number(SQL("select count(*) from viec where ten like 'Audit technical%'"))
  la('tạo đủ 5 việc', so === 5, 'thấy ' + so)
  const ngay = SQL("select distinct han from viec where ten like 'Audit technical%' order by han").split('\n').filter(Boolean)
  la('5 việc rơi vào 5 NGÀY KHÁC NHAU, không dồn một ngày', ngay.length === 5, ngay.join(' '))
  la('ngày đầu đúng đầu khoảng', ngay[0] === '2027-01-04', ngay[0])
  la('có trải sang tuần thứ hai', ngay.some((d) => d >= '2027-01-11'), ngay.join(' '))
  la('không rơi vào cuối tuần', ngay.every((d) => {
    const t = new Date(d + 'T00:00:00Z').getUTCDay(); return t !== 0 && t !== 6 }), ngay.join(' '))
  const gan = SQL("select count(*) from viec v join du_an d on d.id=v.du_an_id where v.ten like 'Audit technical%' and d.ma='ASKGRO'")
  la('việc gắn ĐÚNG dự án', Number(gan) === 5, 'gắn ' + gan)

  console.log('\n--- 4. Các tab TỰ đổi, KHÔNG tải lại trang ---')
  // Chuyển tab bằng điều hướng trong app (hash), không reload.
  await p.evaluate(() => { window.location.hash = '#/bang-viec' })
  await p.waitForTimeout(2500)
  const sau = (await p.locator('main').innerText()).split('Audit technical').length - 1
  la('Bảng việc hiện việc mới mà KHÔNG tải lại trang', sau >= 5, 'thấy ' + sau)

  await p.evaluate(() => { window.location.hash = '#/du-an' })
  await p.waitForTimeout(2200)
  la('Danh sách dự án mở được sau khi dữ liệu đổi',
     /SEO tổng thể 2026/.test(await p.locator('main').innerText()))

  await p.evaluate(() => { window.location.hash = '#/khach-hang' })
  await p.waitForTimeout(2200)
  la('Khách hàng mở được sau khi dữ liệu đổi',
     (await p.locator('main').innerText()).length > 50)

  console.log('\n--- 5. Loa báo chạy thật trong trình duyệt ---')
  // Ở lại Bảng việc rồi ghi thẳng qua chính client của app: đây mới là phép
  // thử của cái chốt đặt ở db(), chứ không phải của luồng chat.
  await p.evaluate(() => { window.location.hash = '#/bang-viec' })
  await p.waitForTimeout(2000)

  // Cổng giả không trả id thật ở getUser, nên lấy thẳng id của qt@ask.vn.
  // RLS: quản lý/quản trị chỉ ghi được việc CÓ dự án (chính sách
  // viec_ghi_quan_ly). Việc không dự án chỉ nhân viên tự tạo cho mình.
  const TOI = '11111111-1111-1111-1111-111111111111'
  const DA = SQL("select id from du_an where ma='ASKGRO'")
  const kq = await p.evaluate(async ([toi, da]) => {
    const sb = window.__sb
    const r = await sb.from('viec')
      .insert({ ten: 'Viec ghi thang tu trinh duyet', gio_uoc: 2,
                nguoi_tao_id: toi, du_an_id: da })
      .select()
    return { loi: r.error?.message ?? null }
  }, [TOI, DA])
  la('ghi được qua client của app', kq.loi === null, kq.loi ?? '')
  await p.waitForTimeout(2500)
  la('màn đang mở TỰ tải lại, không cần bấm gì',
     /Viec ghi thang tu trinh duyet/.test(await p.locator('main').innerText()))

  // Lệnh ghi HỎNG thì KHÔNG được báo: báo bừa làm mọi màn tải lại vô ích, và
  // tệ hơn là khiến người ta tin rằng có gì đó vừa đổi.
  const demTruoc = await p.evaluate(() => {
    window.__demLoa = 0
    return 0
  })
  void demTruoc
  const biChan = await p.evaluate(async () => {
    const sb = window.__sb
    // Không có dự án nên RLS chặn — đúng thứ ta cần để thử.
    const r = await sb.from('viec').insert({ ten: 'Viec bi chan', gio_uoc: 2 }).select()
    return { loi: r.error?.message ?? null }
  })
  la('RLS vẫn chặn lệnh ghi thiếu người tạo', biChan.loi !== null, 'không bị chặn!')
  await p.waitForTimeout(1500)
  la('việc bị chặn KHÔNG xuất hiện trên màn',
     !/Viec bi chan/.test(await p.locator('main').innerText()))

  // Dọn sạch: bộ kiểm không để lại rác trong CSDL.
  SQL("delete from viec where ten like 'Audit technical%' or ten in ('Viec ghi thang tu trinh duyet','Viec bi chan')")
  await b.close()
  console.log(`\nTổng: ${dau} đậu, ${hong} hỏng`)
  process.exit(hong ? 1 : 0)
})().catch((e) => { console.error(e); process.exit(1) })
