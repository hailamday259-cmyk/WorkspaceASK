// Kiểm màn Phòng SEO bằng trình duyệt thật.
//
// CẦN: Postgres + PostgREST + cổng giả + Vite ở cổng 5178, với 11 migration,
// seed_thu.sql, chuan_skill.sql, hai agent trong agent_du_an và vài việc gắn
// chuẩn. KHÔNG chạy với project Supabase thật: nó đọc ghi CSDL.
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
  await p.goto('http://localhost:5178/#/phong-lam-viec', { waitUntil: 'networkidle' });
  await p.waitForTimeout(2500);
  console.log('tràn ngang ở 390px:', await p.evaluate(() => Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth)), 'px');
  console.log('màu tiêu đề nền tối:', await p.locator('h1').first().evaluate(e => getComputedStyle(e).color));
  console.log('tab dự án bấm được ở màn hẹp:', await p.locator('button:text-is("Technical SEO")').count() ? '✓' : '✗');
  await p.screenshot({ path: '/tmp/claude-0/s/042265866766/scratchpad/shots/phong-toi.png', fullPage: true, scale: 'css' });
  console.log('lỗi JS:', loi.length ? loi.slice(0,2).join(' | ') : 'không có');
  await p.close(); await b.close();
})();
