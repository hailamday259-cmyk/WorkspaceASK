// Kiểm hai lỗi người dùng báo ở hộp "Thêm khách hàng":
//   1. gõ một ký tự là con trỏ bật ra, ô trống lại
//   2. chuyển tab rồi quay lại thì hộp thoại tự tắt
//
// Phải gõ TỪNG PHÍM. Bản kiểm cũ dùng p.fill(), tức đặt thẳng giá trị vào DOM
// một nhát, nên lỗi (1) không hiện ra — fill không phải cách người ta gõ.
//
// CẦN: Postgres + PostgREST + cổng giả + Vite ở cổng 5178, chạy vite dev (cần
// window.__sb). KHÔNG chạy với project Supabase thật: nó ghi vào CSDL.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1400, height: 1000 } });
  let hong = 0;
  const la = (ten, that, them = '') => {
    console.log(`${that ? '✓' : '✗ HỎNG'} ${ten}${them ? ' — ' + them : ''}`);
    if (!that) hong++;
  };
  p.on('pageerror', e => la('không lỗi JS', false, e.message));
  await p.goto('http://localhost:5178/', { waitUntil: 'domcontentloaded' });
  await p.fill('input[type=email]','ql@ask.vn'); await p.fill('input[type=password]','123456');
  await p.click('button:has-text("Vào làm việc")'); await p.waitForTimeout(2500);
  await p.goto('http://localhost:5178/#/khach-hang', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);
  await p.locator('button:text-is("Thêm khách hàng")').first().click();
  await p.waitForTimeout(600);

  const CHU = 'Sàn gỗ Phương Nam';
  const o = p.locator('input[placeholder="Công ty TNHH ..."]');
  await o.click();
  await p.keyboard.type(CHU, { delay: 60 });
  await p.waitForTimeout(400);
  la('gõ từng phím giữ đủ chữ', await o.inputValue() === CHU,
     JSON.stringify(await o.inputValue()));
  la('con trỏ không bật khỏi ô',
     await p.evaluate(() => document.activeElement?.getAttribute('placeholder')) === 'Công ty TNHH ...');

  // Gõ tiếp vào ô khác: ô đầu không được mất chữ.
  const n = p.locator('input[placeholder="Sàn gỗ"]');
  await n.click(); await p.keyboard.type('Nội thất', { delay: 60 });
  la('ô Ngành cũng giữ đủ chữ', await n.inputValue() === 'Nội thất', JSON.stringify(await n.inputValue()));
  la('ô Tên không mất chữ khi gõ ô khác', await o.inputValue() === CHU);

  // Supabase làm mới token mỗi khi tab sáng lại. Trước đây việc đó tháo cả app.
  const r = await p.evaluate(async () => {
    const x = await window.__sb.auth.refreshSession();
    return x.error ? 'LOI ' + x.error.message : 'xong';
  });
  la('làm mới token chạy được', r === 'xong', r);
  await p.waitForTimeout(2500);
  la('làm mới token KHÔNG tắt hộp thoại', await p.locator('[role=dialog]').count() > 0);
  if (await p.locator('[role=dialog]').count())
    la('chữ đang gõ dở vẫn còn sau khi làm mới', await o.inputValue() === CHU,
       JSON.stringify(await o.inputValue()));

  console.log(hong ? `\nHỎNG ${hong} phép` : '\nĐẬU hết');
  await p.close(); await b.close();
  process.exit(hong ? 1 : 0);
})();
