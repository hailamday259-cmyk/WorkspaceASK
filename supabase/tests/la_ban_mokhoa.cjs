// Kiểm màn La bàn dự án bằng trình duyệt thật.
//
// CẦN: Postgres + PostgREST + cổng giả + Vite ở cổng 5178, với 10 migration và
// 5 tài khoản thử. KHÔNG chạy với project Supabase thật: nó ghi vào CSDL.
//
const { chromium } = require('playwright');
const vao = async (p, ai) => {
  await p.goto('http://localhost:5178/', { waitUntil: 'networkidle' });
  await p.fill('input[type=email]', ai + '@ask.vn'); await p.fill('input[type=password]', '123456');
  await p.click('button:has-text("Vào làm việc")'); await p.waitForTimeout(2200);
  await p.goto('http://localhost:5178/#/ho-so-du-an', { waitUntil: 'networkidle' });
  await p.waitForTimeout(2200);
};
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const loi = [];
  // quản lý mở khoá mục đã duyệt
  let p = await b.newPage({ viewport: { width: 1500, height: 1100 } });
  p.on('pageerror', e => loi.push(e.message));
  await vao(p, 'ql');
  await p.locator('button:text-is("Sửa")').first().click();
  await p.waitForTimeout(600);
  const n = await p.locator('button:has-text("Mở khoá để sửa")').count();
  console.log('quản lý thấy nút Mở khoá:', n > 0 ? '✓' : '✗');
  if (n) { await p.locator('button:has-text("Mở khoá để sửa")').first().click(); await p.waitForTimeout(2500); }
  let t = await p.locator('main').innerText();
  console.log('sau mở khoá:', (t.match(/\d+ đã duyệt[\s\S]{0,40}?\d+ nháp/) || ['KHÔNG'])[0].replace(/\n/g,' '));
  await p.close();
  // nhân viên sửa lại được
  p = await b.newPage({ viewport: { width: 1500, height: 1100 } });
  p.on('pageerror', e => loi.push(e.message));
  await vao(p, 'nv');
  await p.locator('button:text-is("Sửa")').first().click();
  await p.waitForTimeout(600);
  await p.locator('textarea').first().fill('Sửa lại sau khi quản lý mở khoá');
  await p.click('button:has-text("Lưu nháp")');
  await p.waitForTimeout(2500);
  t = await p.locator('main').innerText();
  console.log('nhân viên sửa lại được, không báo lỗi:', /không đủ quyền|Không lưu được/.test(t) ? '✗ VẪN CHẶN' : '✓');
  await p.close();
  console.log('lỗi JS:', loi.length ? loi.slice(0,2).join(' | ') : 'không có');
  await b.close();
})();
