/**
 * KHÔNG chạy với project Supabase thật. Chỉ chạy với cổng giả dưới máy.
 *
 * Kiểm đúng cảnh người dùng gặp: dán kế hoạch kiểu markdown, bảng định mức
 * trống, model không trả giờ. Trước đây ra 13 dòng «Chưa biết mất bao nhiêu
 * giờ» và 0 việc. Nay phải ra việc, có giờ tạm tính, trải đúng tuần.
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
  SQL("delete from viec where ten like 'KH thu nghiem%'")
  SQL("delete from du_an where ma = 'THUNGHIEMZ'")
}

;(async () => {
  DON()
  const b = await chromium.launch({ args: ['--no-sandbox'] })
  const p = await b.newPage({ viewport: { width: 1360, height: 1000 } })

  // Model trả về việc KHÔNG có giờ và KHÔNG có ngày — đúng như ảnh người
  // dùng gửi. Khoảng thời gian phải do app tự đọc từ câu.
  const y = (ten) => ({ loai: 'tao_viec', ten, so_luong: 1, du_an: 'Thu Nghiem Z',
    nguoi: null, han: null, som_nhat: null, gio_uoc: null, uu_tien: 3,
    tu_ngay: null, den_ngay: null, ly_do: null, ten_mien: null })

  await p.route('**/functions/v1/agent', async (r) => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS })
    const t = r.request().postDataJSON() || {}
    if (t.liet_ke_model) return r.fulfill({ status: 200, contentType: 'application/json',
      headers: CORS, body: JSON.stringify({ ben: 'openai', data: [] }) })
    await r.fulfill({ status: 200, contentType: 'application/json', headers: CORS,
      body: JSON.stringify({ tom_tat: 'Tạo 5 việc theo kế hoạch.', ben: 'openai',
        mo_hinh: 'gpt-4o-mini', ton: { vao: 0, ra: 0 }, y_dinh: [
          // Tên PHẢI không khớp dòng nào trong bảng định mức, vì bộ kiểm
          // này kiểm đúng một điều: KHÔNG tra được giờ thì vẫn ra việc với
          // giờ tạm tính. Tên khớp định mức thì nó lấy giờ thật, và bộ kiểm
          // mất ý nghĩa. Giờ thật do dinh_muc.cjs kiểm.
          y('KH thu nghiem viec la A'), y('KH thu nghiem viec la B'),
          y('KH thu nghiem viec la C'), y('KH thu nghiem viec la D'),
          y('KH thu nghiem viec la E'),
        ] }) })
  })

  await p.goto(G + '/#/', { waitUntil: 'networkidle' })
  await p.fill('input[type=email]', 'qt@ask.vn')
  await p.fill('input[type=password]', '123456')
  await p.click('button[type=submit]'); await p.waitForTimeout(2500)

  console.log('\n--- 1. Không biết giờ thì VẪN ra việc ---')
  await p.locator('textarea').first().fill(
    // Hai tuần đầu tháng 1/2027: 01/01 là thứ Sáu, nên khoảng 01→10 có 6
    // ngày làm việc. Chọn ca này chứ không chọn "tuan dau thang 1" — tuần
    // đầu tháng ấy chỉ có ĐÚNG MỘT ngày làm việc, trải hay không cũng vậy,
    // nên nó không chứng minh được gì.
    'Tao timeline viec SEO 2 tuan dau thang 1 cho du an Thu Nghiem Z theo bang duoi')
  await p.getByRole('button', { name: 'Gửi', exact: true }).click()
  await p.waitForTimeout(3200)
  const man = await p.locator('main').innerText()
  la('KHÔNG còn dòng «Chưa biết ... mất bao nhiêu giờ»',
     !/mất bao nhiêu giờ/.test(man), man.slice(0, 300))
  la('ra đủ 5 việc', /Việc sẽ tạo \(5\)/.test(man), man.slice(0, 400))
  la('ghi rõ giờ là TẠM TÍNH, không giấu', /tạm tính/.test(man), man.slice(0, 500))
  la('có dòng giải thích tạm tính là gì', /app tự đặt/.test(man))
  la('vẫn đề xuất tạo dự án chưa có', /Dự án chưa có, sẽ tạo mới/.test(man))

  console.log('\n--- 2. "2 tuần đầu tháng 1" được trải ra nhiều ngày ---')
  await p.getByRole('button', { name: 'Xác nhận và gửi duyệt', exact: true }).click()
  await p.waitForTimeout(3500)
  const so = SQL("select count(*) from viec where ten like 'KH thu nghiem%'")
  la('tạo đủ 5 việc trong CSDL', so === '5', so)
  const ngay = SQL("select count(distinct han) from viec where ten like 'KH thu nghiem%'")
  la('KHÔNG dồn hết vào một ngày', Number(ngay) > 1, `${ngay} ngày khác nhau`)
  const khoang = SQL("select min(han)||' → '||max(han) from viec where ten like 'KH thu nghiem%'")
  la('rơi đúng 2 tuần đầu tháng 1, không lấn ra ngoài',
     khoang === '2027-01-01 → 2027-01-08' || /^2027-01-0[1-9] → 2027-01-(0[1-9]|10)$/.test(khoang),
     khoang)
  const cuoiTuan = SQL("select count(*) from viec where ten like 'KH thu nghiem%' and extract(isodow from han) > 5")
  la('không việc nào rơi vào cuối tuần', cuoiTuan === '0', cuoiTuan)
  const gio = SQL("select distinct gio_uoc from viec where ten like 'KH thu nghiem%'")
  la('tên không có trong định mức thì ghi giờ tạm tính', gio === '2.00' || gio === '2', gio)
  la('việc gắn đúng dự án vừa tạo',
     SQL("select count(*) from viec v join du_an d on d.id=v.du_an_id where d.ma='THUNGHIEMZ'") === '5')

  console.log('\n--- 3. Skill lập lịch có trong kho ---')
  await p.goto(G + '/#/kho-skill', { waitUntil: 'networkidle' })
  await p.waitForTimeout(2000)
  la('kho skill có skill lập lịch',
     /lap_lich_tu_ke_hoach/.test(await p.locator('main').innerText()))

  DON()
  await b.close()
  console.log(`\nTổng: ${dau} đậu, ${hong} hỏng`)
  process.exit(hong ? 1 : 0)
})().catch((e) => { console.error(e); DON(); process.exit(1) })
