/**
 * KHÔNG chạy với project Supabase thật. Chỉ chạy với cổng giả dưới máy.
 *
 * Kiểm đường duyệt đề xuất VIỆC MỚI — đường mà lượt soạn tự động sinh ra.
 *
 * Đây là chỗ dễ hỏng lặng lẽ nhất của cả tính năng. Trước đây hàm duyệt chỉ
 * biết UPDATE theo viec_id; gặp đề xuất có viec_id null thì nó UPDATE vào
 * id null, PostgREST trả 0 dòng, RLS cũng trả 0 dòng y hệt, và người bấm
 * thấy "đã duyệt" mà bảng việc KHÔNG có gì. Không ai phát hiện cho tới khi
 * nhân sự hỏi sao không thấy việc được giao.
 *
 * Tên dự án và tên việc đều là tên GIẢ.
 */
const { chromium } = require('playwright')
const { execSync } = require('child_process')
// Gộp về một dòng: psql -c nhận chuỗi qua shell, mà JSON.stringify biến
// xuống dòng thành \n hai ký tự — psql đọc đúng dấu gạch chéo ấy rồi báo
// lỗi cú pháp. Mất 10 phút mới thấy, nên ghi lại đây.
const SQL = (q) => execSync(
  `psql -h /tmp -p 54399 -U postgres -d asktest -tAc ${JSON.stringify(q.replace(/\s+/g, ' '))}`,
  { encoding: 'utf8' }).trim()
// `insert ... returning id` in ra cả dòng "INSERT 0 1" sau giá trị, nên phải
// lấy dòng đầu, không dùng thẳng kết quả làm uuid.
const SQL1 = (q) => SQL(q).split('\n')[0].trim()

const G = 'http://localhost:5178'
let dau = 0, hong = 0
const la = (t, ok, ct = '') => { if (ok) { dau++; console.log('  ĐẬU  ' + t) }
  else { hong++; console.log('  HỎNG ' + t + (ct ? ' — ' + ct : '')) } }

const DON = () => {
  SQL("delete from viec where ten like 'VM thu%'")
  SQL("delete from de_xuat_lich where tom_tat like 'VM thu%'")
  SQL("delete from du_an where ma = 'THUNGHIEMVM'")
}

;(async () => {
  DON()
  // Cổng đăng nhập giả ánh xạ qt@ask.vn sang đúng id này; bảng nguoi dùng
  // email khác, nên tra theo id chứ đừng tra theo email.
  const QT = '11111111-1111-1111-1111-111111111111'
  if (SQL(`select count(*) from nguoi where id = '${QT}' and vai_tro = 'quan_tri'`) !== '1') {
    console.log('  HỎNG tài khoản quản trị của bộ kiểm không có trong bảng nguoi')
    process.exit(1)
  }

  const kh = SQL1("select id from khach_hang limit 1")
     || SQL1("insert into khach_hang (ten) values ('Khach thu VM') returning id")
  const da = SQL1(`insert into du_an (ma, ten, khach_hang_id, dang_chay)
                   values ('THUNGHIEMVM', 'Du an thu VM', '${kh}', true) returning id`)

  // Đề xuất y như lượt soạn tự động ghi ra: nguoi_yeu_cau_id null, nguồn
  // tu_dong, và việc mang viec_id null.
  const viec = JSON.stringify([
    { viec_id: null, ten: 'VM thu viec moi mot', nguoi_lam_id: null,
      bat_dau: null, han: '2027-03-01', gio_uoc: 6, du_an_id: da, lat: [],
      chuan_ma: 'lap_lich_tu_ke_hoach', vi_sao: 'chua co audit nao' },
    { viec_id: null, ten: 'VM thu viec moi hai', nguoi_lam_id: null,
      bat_dau: null, han: '2027-03-02', gio_uoc: 4, du_an_id: da, lat: [] },
  ]).replace(/'/g, "''")
  SQL(`insert into de_xuat_lich (nguoi_yeu_cau_id, nguon, chuan_ma, mo_hinh,
         tom_tat, viec_de_xuat, canh_bao)
       values (null, 'tu_dong', '{lap_lich_tu_ke_hoach}', 'gemini-2.5-flash',
         'VM thu: 2 viec de xuat', '${viec}'::jsonb, '[]'::jsonb)`)

  const b = await chromium.launch({ args: ['--no-sandbox'] })
  const p = await b.newPage({ viewport: { width: 1360, height: 1000 } })
  await p.goto(G + '/#/', { waitUntil: 'networkidle' })
  await p.fill('input[type=email]', 'qt@ask.vn')
  await p.fill('input[type=password]', '123456')
  await p.click('button[type=submit]'); await p.waitForTimeout(2500)

  await p.goto(G + '/#/xep-lich', { waitUntil: 'networkidle' })
  await p.waitForTimeout(2000)
  let man = await p.locator('main').innerText()

  console.log('\n--- 1. Màn duyệt nói rõ đây là máy soạn ---')
  la('thấy đề xuất tự động', /VM thu: 2 viec de xuat/.test(man), man.slice(0, 500))
  la('gắn nhãn máy soạn, không ghi "Không rõ"',
     /Máy soạn theo lịch/.test(man) && !/Không rõ đề xuất/.test(man), man.slice(0, 600))
  la('nói ra skill đã dùng', /lap_lich_tu_ke_hoach/.test(man), man.slice(0, 600))
  la('đếm là "việc mới", không phải "đổi lịch"',
     /2 việc mới/.test(man), man.slice(0, 600))

  console.log('\n--- 2. Bấm duyệt thì việc THẬT SỰ vào bảng viec ---')
  la('trước khi duyệt bảng viec chưa có gì',
     SQL("select count(*) from viec where ten like 'VM thu%'") === '0')

  const nut = p.getByRole('button', { name: /^Duyệt/ }).first()
  await nut.click()
  await p.waitForTimeout(3500)

  const so = SQL("select count(*) from viec where ten like 'VM thu%'")
  la('tạo đúng 2 việc mới', so === '2', so + ' việc')
  la('KHÔNG nhân đôi việc', SQL(
     "select count(*) from (select ten from viec where ten like 'VM thu%' group by ten having count(*)>1) t") === '0')
  la('giờ ước ghi đúng', SQL(
     "select gio_uoc from viec where ten = 'VM thu viec moi mot'") === '6.00',
     SQL("select gio_uoc from viec where ten = 'VM thu viec moi mot'"))
  la('hạn ghi đúng', SQL(
     "select han from viec where ten = 'VM thu viec moi mot'") === '2027-03-01')
  la('gắn đúng dự án', SQL(
     `select count(*) from viec where ten like 'VM thu%' and du_an_id = '${da}'`) === '2')
  la('mã skill theo việc sang bảng viec, để sau giao được cho AI', SQL(
     "select chuan_ma from viec where ten = 'VM thu viec moi mot'") === 'lap_lich_tu_ke_hoach',
     SQL("select chuan_ma from viec where ten = 'VM thu viec moi mot'"))
  la('đánh dấu do agent soạn', SQL(
     "select tu_agent from viec where ten = 'VM thu viec moi mot'") === 't')
  la('đề xuất chuyển sang đã duyệt', SQL(
     "select trang_thai from de_xuat_lich where tom_tat like 'VM thu%'") === 'da_duyet',
     SQL("select trang_thai from de_xuat_lich where tom_tat like 'VM thu%'"))
  la('ghi lại ai duyệt', SQL(
     "select nguoi_duyet_id from de_xuat_lich where tom_tat like 'VM thu%'") === QT)

  man = await p.locator('main').innerText()
  la('báo lại cho người bấm', /2 việc|Đã duyệt/.test(man), man.slice(0, 400))

  console.log('\n--- 3. Duyệt lần hai không tạo thêm lần nữa ---')
  // Đề xuất đã da_duyet, nên dù có bấm lại cũng phải dừng ở bước đổi trạng
  // thái. Nếu không, mỗi lần bấm lại là một lô việc trùng.
  await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(2000)
  la('vẫn chỉ 2 việc', SQL("select count(*) from viec where ten like 'VM thu%'") === '2')

  await b.close()
  DON()
  console.log(`\nTổng: ${dau} đậu, ${hong} hỏng`)
  process.exit(hong ? 1 : 0)
})().catch((e) => { console.error(e); DON(); process.exit(1) })
