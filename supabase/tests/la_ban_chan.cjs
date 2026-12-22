// Kiểm màn La bàn dự án bằng trình duyệt thật.
//
// CẦN: Postgres + PostgREST + cổng giả + Vite ở cổng 5178, với 10 migration và
// 5 tài khoản thử. KHÔNG chạy với project Supabase thật: nó ghi vào CSDL.
//
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1500, height: 1100 } });
  const loi = []; p.on('pageerror', e => loi.push(e.message));
  await p.goto('http://localhost:5178/', { waitUntil: 'networkidle' });
  await p.fill('input[type=email]','nv@ask.vn'); await p.fill('input[type=password]','123456');
  await p.click('button:has-text("Vào làm việc")'); await p.waitForTimeout(2200);
  await p.goto('http://localhost:5178/#/ho-so-du-an', { waitUntil: 'networkidle' });
  await p.waitForTimeout(2200);
  // Mở đúng thẻ đang ở trạng thái đã duyệt: thẻ có nội dung đã hiện.
  // Thẻ đã duyệt là C-DA-01.
  const ds = await p.locator('p.font-mono').allInnerTexts();
  const i = ds.findIndex(x => x.trim() === 'C-DA-01');
  console.log('thẻ C-DA-01 ở vị trí', i, '— các mã:', ds.slice(0,6).join(','));
  await p.locator('button:text-is("Sửa")').nth(i).click();
  await p.waitForTimeout(600);
  await p.locator('textarea').first().fill('Nhân viên cố sửa bản đã duyệt');
  await p.click('button:has-text("Lưu nháp")');
  await p.waitForTimeout(2500);
  const t = await p.locator('main').innerText();
  const bao = (t.match(/Bạn không đủ quyền[^\n]*|Không lưu được[^\n]*|row-level security[^\n]*/) || [null])[0];;
  console.log('có báo lỗi ra màn hình:', bao ? '✓' : '✗ IM LẶNG');
  console.log('câu báo:', bao ? bao.slice(0, 150) : '(không có)');
  await p.screenshot({ path: '/tmp/claude-0/s/042265866766/scratchpad/shots/la-ban-chan.png', fullPage: true, scale: 'css' });
  await p.close(); await b.close();
})();
