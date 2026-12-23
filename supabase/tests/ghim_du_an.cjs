// Kiểm phần ghim lệnh vào ĐÚNG dự án Supabase mà app đang gọi.
//
// Chạy kèm một cổng giả mang đúng tên miền dạng <mã>.supabase.co, và ÉP
// Chromium phân giải về 127.0.0.1: không ép thì nó gọi thẳng ra Supabase
// thật, vì Chromium dùng DNS riêng, bỏ qua /etc/hosts.
//
// KHÔNG chạy với project Supabase thật.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox',
    // Chromium phân giải tên miền bằng DNS riêng, bỏ qua /etc/hosts — không ép
    // thì nó gọi THẲNG RA Supabase thật của anh.
    '--proxy-server=direct://','--host-resolver-rules=MAP abcdefghijklmnopqrst.supabase.co 127.0.0.1'] });
  const ctx = await b.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1400, height: 1100 },
                                   permissions: ['clipboard-read','clipboard-write'] });
  const p = await ctx.newPage();
  let hong = 0;
  const la = (t, ok, x='') => { console.log(`${ok?'✓':'✗ HỎNG'} ${t}${x?' — '+x:''}`); if(!ok) hong++; };
  await p.goto('http://localhost:5179/', { waitUntil: 'domcontentloaded' });
  await p.fill('input[type=email]','qt@ask.vn'); await p.fill('input[type=password]','123456');
  await p.click('button:has-text("Vào làm việc")'); await p.waitForTimeout(3000);
  await p.evaluate(() => { window.location.hash = '#/may-agent'; });
  await p.waitForTimeout(2000);
  const t = await p.locator('body').innerText();
  la('nói rõ đã ghim vào đúng dự án', /ghim vào dự án/.test(t));
  la('và in đúng mã dự án', t.includes('abcdefghijklmnopqrst'));
  la('khối lệnh mang cờ --remote đúng mã',
     t.includes('--remote=abcdefghijklmnopqrst'));
  la('KHÔNG còn cảnh báo chưa ghim', !/Chưa đọc được mã dự án/.test(t));
  await p.screenshot({ path: '/tmp/claude-0/s/042265866766/scratchpad/shots/ghim.png', fullPage: true, scale: 'css' });
  await b.close();
  console.log(hong ? `\nHỎNG ${hong}` : '\nĐẬU hết');
  process.exit(hong?1:0);
})();
