// Kiểm màn Dọn việc: xoá theo khoảng thời gian + dự án, và xoá theo cụm AI.
//
// Phép quan trọng nhất là phép CẢNH BÁO XOÁ LÂY. viec.viec_cha_id là
// "on delete cascade": xoá việc cha thì việc con biến mất theo, kể cả việc
// con nằm NGOÀI khoảng ngày đang chọn. Bộ này dựng đúng cái bẫy đó — một
// việc cha hạn 10/12 có việc con hạn 20/3 năm sau — rồi đòi màn phải nêu
// việc con ra TRƯỚC khi xoá. Chỉ đếm số việc khớp bộ lọc thì bẫy này lọt.
//
// KHÔNG chạy với project Supabase thật.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1400, height: 1000 } });
  let hong = 0;
  const la = (t, ok, them = '') => {
    console.log(`${ok ? '✓' : '✗ HỎNG'} ${t}${them ? ' — ' + them : ''}`); if (!ok) hong++;
  };
  p.on('pageerror', (e) => la('không lỗi JS', false, e.message));

  await p.goto('http://localhost:5178/', { waitUntil: 'domcontentloaded' });
  await p.fill('input[type=email]', 'qt@ask.vn');
  await p.fill('input[type=password]', '123456');
  await p.click('button:has-text("Vào làm việc")');
  await p.waitForTimeout(2800);
  await p.goto('http://localhost:5178/#/don-viec', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2000);

  let t = await p.locator('body').innerText();
  la('mở được màn Dọn việc', /Dọn việc/.test(t));
  la('cảnh báo xoá không lấy lại được', /không lấy lại được/i.test(t));

  // ---------- lọc 01/12 → 31/12 ----------
  await p.locator('input[type=date]').first().fill('2026-12-01');
  await p.locator('input[type=date]').nth(1).fill('2026-12-31');
  await p.click('button:has-text("Xem trước danh sách")');
  await p.waitForTimeout(1500);
  t = await p.locator('body').innerText();

  la('nêu đúng số việc khớp bộ lọc', /2 việc khớp bộ lọc/.test(t), t.match(/\d+ việc khớp[^\n]*/)?.[0]);
  la('liệt kê việc cha trong khoảng', /DV Cha thang 12/.test(t));
  la('liệt kê việc lẻ trong khoảng', /DV Le trong khoang/.test(t));
  la('KHÔNG lôi việc ngoài khoảng vào', !/DV Ngoai khoang thang 3/.test(t));

  // cái bẫy
  la('CẢNH BÁO việc con bị xoá lây', /bị xoá LÂY/i.test(t));
  la('và gọi đúng tên việc con đó', /DV Con thang 3 nam sau/.test(t));
  la('nút xoá cộng cả việc con vào con số', /Xoá 3 việc này/.test(t),
     t.match(/Xoá \d+ việc này/)?.[0]);

  // ---------- xoá thật ----------
  await p.click('button:has-text("Xoá 3 việc này")');
  await p.waitForTimeout(2000);
  t = await p.locator('body').innerText();
  la('báo đã xoá đúng 3 việc', /Đã xoá 3 việc/.test(t), t.match(/Đã xoá[^\n.]*/)?.[0]);

  // ---------- việc ngoài khoảng PHẢI còn ----------
  await p.locator('input[type=date]').first().fill('2027-01-01');
  await p.locator('input[type=date]').nth(1).fill('2027-12-31');
  await p.click('button:has-text("Xem trước danh sách")');
  await p.waitForTimeout(1500);
  t = await p.locator('body').innerText();
  la('việc ngoài khoảng VẪN CÒN sau khi xoá', /DV Ngoai khoang thang 3/.test(t));
  la('việc con đã bị xoá cùng việc cha', !/DV Con thang 3 nam sau/.test(t));

  // ---------- tab cụm ----------
  await p.click('button:has-text("Theo cụm AI soạn")');
  await p.waitForTimeout(1500);
  t = await p.locator('body').innerText();
  la('tab cụm mở được', /Xoá cụm|Chưa có việc nào do AI tạo/.test(t));

  console.log(hong ? `\n${hong} HỎNG` : '\nTất cả đậu');
  await b.close();
  process.exit(hong ? 1 : 0);
})();
