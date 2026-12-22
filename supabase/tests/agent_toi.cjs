// Kiểm màn Agent của dự án bằng trình duyệt thật.
//
// CẦN: Postgres + PostgREST + cổng giả + Vite ở cổng 5178, với 11 migration,
// supabase/tests/seed_thu.sql và supabase/seed/chuan_skill.sql đã nạp.
// KHÔNG chạy với project Supabase thật: nó ghi vào CSDL.
//
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' });
  const loi = []; p.on('pageerror', e => loi.push(e.message));
  await p.goto('http://localhost:5178/', { waitUntil: 'networkidle' });
  await p.fill('input[type=email]','ql@ask.vn'); await p.fill('input[type=password]','123456');
  await p.click('button:has-text("Vào làm việc")'); await p.waitForTimeout(2200);
  await p.evaluate(() => document.documentElement.classList.add('dark'));
  await p.goto('http://localhost:5178/#/agent', { waitUntil: 'networkidle' });
  await p.waitForTimeout(2500);
  const tran = await p.evaluate(() => Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth));
  const mau = await p.locator('h1').first().evaluate(e => getComputedStyle(e).color);
  console.log('tràn ngang ở 390px:', tran, 'px');
  console.log('màu tiêu đề nền tối:', mau);
  console.log('bảng cuộn ngang được:', await p.locator('.overflow-x-auto').count() > 0 ? '✓' : '✗');
  await p.screenshot({ path: '/tmp/claude-0/s/042265866766/scratchpad/shots/agent-toi.png', fullPage: true, scale: 'css' });
  console.log('lỗi JS:', loi.length ? loi.slice(0,2).join(' | ') : 'không có');
  await p.close(); await b.close();
})();
