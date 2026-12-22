// Kiểm màn Khách hàng bằng trình duyệt thật.
//
// CẦN: Postgres + PostgREST + cổng giả + Vite ở cổng 5178, với 11 migration và
// supabase/tests/seed_thu.sql đã nạp.
// KHÔNG chạy với project Supabase thật: nó ghi vào CSDL.
//
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, colorScheme: 'dark',
                              acceptDownloads: true });
  const loi = []; p.on('pageerror', e => loi.push(e.message));
  await p.goto('http://localhost:5178/', { waitUntil: 'networkidle' });
  await p.fill('input[type=email]','ql@ask.vn'); await p.fill('input[type=password]','123456');
  await p.click('button:has-text("Vào làm việc")'); await p.waitForTimeout(2200);
  await p.evaluate(() => document.documentElement.classList.add('dark'));
  await p.goto('http://localhost:5178/#/khach-hang', { waitUntil: 'networkidle' });
  await p.waitForTimeout(2500);
  const tran = await p.evaluate(() => Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth));
  console.log('tràn ngang ở 390px:', tran, 'px');
  console.log('màu tiêu đề nền tối:', await p.locator('h1').first().evaluate(e => getComputedStyle(e).color));
  // tải CSV
  const [tai] = await Promise.all([
    p.waitForEvent('download', { timeout: 15000 }),
    p.click('button:has-text("Xuất CSV")'),
  ]);
  const duong = '/tmp/claude-0/s/042265866766/scratchpad/khach.csv';
  await tai.saveAs(duong);
  const noi = fs.readFileSync(duong, 'utf8');
  console.log('tên tệp:', tai.suggestedFilename());
  console.log('có BOM cho Excel:', noi.charCodeAt(0) === 0xFEFF ? '✓' : '✗');
  console.log('có dòng đầu đề:', noi.includes('"Mã khách"') ? '✓' : '✗');
  console.log('có tên khách:', noi.includes('Sàn gỗ Phương Nam') ? '✓' : '✗');
  console.log('có tên người phụ trách hoặc rỗng:', /"[^"]*"\r?\n?$|"Chính thức"/.test(noi) ? '✓' : '✗');
  console.log('số dòng:', noi.trim().split('\r\n').length);
  await p.screenshot({ path: '/tmp/claude-0/s/042265866766/scratchpad/shots/khach-toi.png', fullPage: true, scale: 'css' });
  console.log('lỗi JS:', loi.length ? loi.slice(0,2).join(' | ') : 'không có');
  await p.close(); await b.close();
})();
