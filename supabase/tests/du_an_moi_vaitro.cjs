// Vai trò không phải quản trị thì KHÔNG được thấy nút Thêm dự án, vì chính
// sách du_an_tao chỉ cho quản trị. Hiện nút cho họ là mời bấm vào rồi nhận
// một câu từ chối — tệ hơn là không hiện.
//
// KHÔNG chạy với project Supabase thật.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  let hong = 0;
  const la = (t, ok, them = '') => {
    console.log(`${ok ? '✓' : '✗ HỎNG'} ${t}${them ? ' — ' + them : ''}`); if (!ok) hong++;
  };
  for (const [tk, vai, duocThem] of [['qt@ask.vn','quản trị',true],
                                     ['ql@ask.vn','quản lý',false],
                                     ['nv@ask.vn','nhân viên',false]]) {
    const p = await b.newPage({ viewport: { width: 1400, height: 1000 } });
    p.on('pageerror', e => la(`${vai}: không lỗi JS`, false, e.message));
    await p.goto('http://localhost:5178/', { waitUntil: 'domcontentloaded' });
    await p.fill('input[type=email]', tk); await p.fill('input[type=password]','123456');
    await p.click('button:has-text("Vào làm việc")'); await p.waitForTimeout(2500);
    await p.evaluate(() => { window.location.hash = '#/du-an'; }); await p.waitForTimeout(2500);
    const co = await p.locator('button:text-is("Thêm dự án")').count();
    la(`${vai}: nút Thêm dự án ${duocThem ? 'có' : 'KHÔNG có'}`, (co > 0) === duocThem);
    const moi = await p.locator('text=chưa nối với khách nào').count();
    la(`${vai}: lời mời nối khách ${duocThem ? 'có' : 'KHÔNG có'}`, (moi > 0) === duocThem);
    await p.close();
  }
  // nền tối, màn hẹp
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' });
  await p.goto('http://localhost:5178/', { waitUntil: 'domcontentloaded' });
  await p.fill('input[type=email]','qt@ask.vn'); await p.fill('input[type=password]','123456');
  await p.click('button:has-text("Vào làm việc")'); await p.waitForTimeout(2500);
  await p.evaluate(() => document.documentElement.classList.add('dark'));
  await p.evaluate(() => { window.location.hash = '#/du-an'; }); await p.waitForTimeout(2500);
  await p.locator('button:text-is("Thêm dự án")').first().click(); await p.waitForTimeout(800);
  const tran = await p.evaluate(() => Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth));
  la(`nền tối 390px: tràn ngang ${tran}px`, tran === 0);
  la('hộp thoại vẫn bấm được ở màn hẹp', await p.locator('[role=dialog] button:text-is("Huỷ")').isEnabled());
  await p.screenshot({ path: '/tmp/claude-0/s/042265866766/scratchpad/shots/duan-toi.png', fullPage: true, scale: 'css' });
  await p.close(); await b.close();
  console.log(hong ? `\nHỎNG ${hong} phép` : '\nĐẬU hết');
  process.exit(hong ? 1 : 0);
})();
