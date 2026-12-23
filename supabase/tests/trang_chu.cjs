// Kiểm thanh Lộ trình setup ở Trang chủ: phải là số THẬT, không phải 17% ghi cứng.
//
// KHÔNG chạy với project Supabase thật.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  let hong = 0;
  const la = (t, ok, x='') => { console.log(`${ok?'✓':'✗ HỎNG'} ${t}${x?' — '+x:''}`); if(!ok) hong++; };
  for (const tối of [false, true]) {
    const p = await b.newPage({ viewport: tối?{width:390,height:844}:{width:1400,height:1000},
                                colorScheme: tối?'dark':'light' });
    p.on('pageerror', e => la('không lỗi JS', false, e.message));
    await p.goto('http://localhost:5178/', { waitUntil: 'domcontentloaded' });
    await p.fill('input[type=email]','qt@ask.vn'); await p.fill('input[type=password]','123456');
    await p.click('button:has-text("Vào làm việc")'); await p.waitForTimeout(3000);
    if (tối) await p.evaluate(() => document.documentElement.classList.add('dark'));
    await p.waitForTimeout(500);
    const t = await p.locator('body').innerText();
    const nhan = tối ? 'nền tối 390px' : 'nền sáng';
    la(`${nhan}: KHÔNG còn con số bịa 17%`, !/17%/.test(t));
    la(`${nhan}: KHÔNG còn đồng hồ giờ bịa`, !/5 giờ 41%|tuần 26%/.test(t));
    la(`${nhan}: thanh setup nói bằng mục hồ sơ thật`,
       /mục hồ sơ chưa duyệt|chưa có dự án nào để điền/.test(t),
       (t.match(/Lộ trình setup[^\n]*/)||[''])[0]);
    if (tối) {
      const tran = await p.evaluate(() => Math.max(0,
        document.documentElement.scrollWidth - document.documentElement.clientWidth));
      la(`nền tối 390px: tràn ngang ${tran}px`, tran === 0);
      await p.screenshot({ path: (process.env.SHOTS || '/tmp') + '/trangchu-toi.png', fullPage: true, scale:'css' });
    } else {
      await p.screenshot({ path: (process.env.SHOTS || '/tmp') + '/trangchu.png', fullPage: true, scale:'css' });
    }
    await p.close();
  }
  await b.close();
  console.log(hong ? `\nHỎNG ${hong} phép` : '\nĐẬU hết');
  process.exit(hong?1:0);
})();
