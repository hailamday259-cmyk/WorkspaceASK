/**
 * KHÔNG chạy với project Supabase thật. Chỉ chạy với cổng giả dưới máy.
 *
 * Người dùng báo: "chỗ kho skill chưa có hiển thị trong app". Nguyên do là
 * màn đọc thẳng bảng chuan_skill, bảng trống thì màn trống. Bộ kiểm này
 * dựng đúng cảnh đó: xoá sạch bảng, rồi xem màn có liệt kê được 13 skill
 * nằm trong mã nguồn và nạp được bằng một nút không.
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

const CO = 14  // bằng SO_SKILL_CO_SAN trong src/lib/skillCoSan.ts
;(async () => {
  const luu = SQL("select count(*) from chuan_skill")
  console.log(`Kho đang có ${luu} skill. Sao lưu rồi dọn để thử cảnh kho trống.`)
  execSync('psql -h /tmp -p 54399 -U postgres -d asktest -q -c "create table if not exists _luu_chuan as select * from chuan_skill; truncate _luu_chuan; insert into _luu_chuan select * from chuan_skill; delete from chuan_skill;"')

  const b = await chromium.launch({ args: ['--no-sandbox'] })
  const p = await b.newPage({ viewport: { width: 1360, height: 1100 } })
  await p.goto(G + '/#/', { waitUntil: 'networkidle' })
  await p.fill('input[type=email]', 'qt@ask.vn')
  await p.fill('input[type=password]', '123456')
  await p.click('button[type=submit]'); await p.waitForTimeout(2200)

  console.log('\n--- 1. Kho trống vẫn LIỆT KÊ được skill trong mã nguồn ---')
  await p.goto(G + '/#/kho-skill', { waitUntil: 'networkidle' })
  await p.waitForTimeout(1800)
  let man = await p.locator('main').innerText()
  la(`nói rõ mã nguồn có ${CO} skill`, new RegExp(`có sẵn ${CO} skill`).test(man), man.slice(0, 260))
  la('nói rõ không có gì bị xoá', /không có gì bị xoá/i.test(man))
  la('liệt kê skill lập lịch mới', /lap_lich_tu_ke_hoach/.test(man))
  la('liệt kê cả skill technical cũ', /cn_technical_crawl_audit/.test(man))
  const soDong = await p.locator('tbody tr').count()
  la(`bảng hiện đủ ${CO} dòng chứ không trống`, soDong === CO, String(soDong))
  la('đánh dấu rõ là «chưa nạp»', /chưa nạp/.test(man))

  console.log('\n--- 2. Bấm một nút là nạp hết ---')
  await p.getByRole('button', { name: new RegExp(`Nạp ${CO} skill`) }).click()
  await p.waitForTimeout(6000)
  const sau = SQL("select count(*) from chuan_skill")
  la(`nạp đủ ${CO} skill vào CSDL`, sau === String(CO), sau)
  la('skill lập lịch có nội dung thật, không rỗng',
     Number(SQL("select length(noi_dung) from chuan_skill where ma='lap_lich_tu_ke_hoach'")) > 3000,
     SQL("select length(noi_dung) from chuan_skill where ma='lap_lich_tu_ke_hoach'"))
  la('skill lập lịch có phần thứ tự ưu tiên lấy từ timeline',
     SQL("select noi_dung like '%Thứ tự ưu tiên%' from chuan_skill where ma='lap_lich_tu_ke_hoach'") === 't')
  la('KHÔNG lọt tên khách hàng thật vào nội dung skill',
     SQL("select count(*) from chuan_skill where noi_dung ~* '(soufeiya|suofeiya|sofeyia)'") === '0')

  await p.waitForTimeout(1500)
  man = await p.locator('main').innerText()
  la('nạp xong thì khối cảnh báo biến mất', !/có sẵn 13 skill/.test(man), man.slice(0, 200))
  la('bảng hiện skill đã nạp kèm phiên bản', /phiên bản/.test(man))

  await b.close()
  execSync('psql -h /tmp -p 54399 -U postgres -d asktest -q -c "drop table if exists _luu_chuan;"')
  console.log(`\nTổng: ${dau} đậu, ${hong} hỏng`)
  process.exit(hong ? 1 : 0)
})().catch((e) => { console.error(e); process.exit(1) })
