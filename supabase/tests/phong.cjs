// Kiểm màn Phòng SEO bằng trình duyệt thật.
//
// CẦN: Postgres + PostgREST + cổng giả + Vite ở cổng 5178, với 11 migration,
// seed_thu.sql, chuan_skill.sql, hai agent trong agent_du_an và vài việc gắn
// chuẩn. KHÔNG chạy với project Supabase thật: nó đọc ghi CSDL.
//
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const loi = [];
  const p = await b.newPage({ viewport: { width: 1500, height: 1300 } });
  p.on('pageerror', e => loi.push(e.message));
  p.on('console', m => { if (m.type()==='error' && !/404|503/.test(m.text())) loi.push(m.text()); });
  await p.goto('http://localhost:5178/', { waitUntil: 'networkidle' });
  await p.fill('input[type=email]','ql@ask.vn'); await p.fill('input[type=password]','123456');
  await p.click('button:has-text("Vào làm việc")'); await p.waitForTimeout(2200);
  await p.goto('http://localhost:5178/#/phong-lam-viec', { waitUntil: 'networkidle' });
  await p.waitForTimeout(2500);
  let t = await p.locator('main').innerText();
  console.log('tiêu đề Phòng SEO:', /Phòng SEO/.test(t) ? '✓' : '✗');
  console.log('số phòng:', (t.match(/(\d+) phòng/) || [, '?'])[1]);
  console.log('nút phòng Technical SEO:', await p.locator('button:text-is("Technical SEO")').count() ? '✓' : '✗');
  console.log('nút phòng Chiến lược SEO:', await p.locator('button:text-is("Chiến lược SEO")').count() ? '✓' : '✗');
  console.log('KHÔNG còn phòng bịa "Báo cáo":', await p.locator('button:text-is("Báo cáo")').count() === 0 ? '✓' : '✗');
  console.log('hết tên người thật cũ:', /Thái Doãn Kiên/.test(t) ? '✗ CÒN' : '✓');
  console.log('hết mã việc bịa KH07:', /KH07-/.test(t) ? '✗ CÒN' : '✓');
  console.log('nói rõ chat phòng chưa lưu được:', t.includes('chưa lưu được') ? '✓' : '✗');
  console.log('báo việc ngoài phòng:', (t.match(/Còn (\d+) việc của dự án không thuộc phòng/) || [, '✗'])[1]);

  const dem = () => p.locator('ul.divide-y > li').count();
  console.log('--- phòng Technical SEO ---');
  console.log('việc mở:', await dem());
  for (const n of ['Chưa giao người', 'Cần duyệt', 'Quá hạn']) {
    await p.locator(`button:has-text("${n}")`).first().click();
    await p.waitForTimeout(600);
    console.log(`${n}:`, await dem(), '→', (await p.locator('ul.divide-y > li').allInnerTexts()).map(x => x.split('\n')[1] || x.slice(0,28)).join(' | ') || '(trống)');
  }
  await p.locator('button:has-text("Tất cả việc mở")').first().click();
  await p.waitForTimeout(600);
  t = await p.locator('main').innerText();
  console.log('việc XONG trễ hạn không nằm trong việc mở:', /đã xong nhưng trễ/.test(t) ? '✗ CÓ' : '✓');
  console.log('việc không gắn chuẩn không lọt vào phòng:', /không gắn chuẩn nào/.test(t) ? '✗ CÓ' : '✓');
  console.log('nhãn Quá hạn hiện:', /Quá hạn/.test(t) ? '✓' : '✗');
  console.log('nhãn Chờ duyệt hiện:', /Chờ duyệt/.test(t) ? '✓' : '✗');
  console.log('nhãn AI đang chạy hiện:', /AI đang chạy/.test(t) ? '✓' : '✗');

  console.log('--- đổi sang phòng Chiến lược SEO ---');
  await p.locator('button:text-is("Chiến lược SEO")').click();
  await p.waitForTimeout(1200);
  t = await p.locator('main').innerText();
  console.log('phòng rỗng nói rõ:', t.includes('chưa có việc nào gắn chuẩn nghề') ? '✓' : '✗');
  await p.screenshot({ path: '/tmp/claude-0/s/042265866766/scratchpad/shots/phong.png', fullPage: true, scale: 'css' });
  console.log('lỗi JS:', loi.length ? loi.slice(0,3).join(' | ') : 'không có');
  await p.close(); await b.close();
})();
