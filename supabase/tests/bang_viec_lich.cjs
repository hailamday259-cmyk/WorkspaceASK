// Kiểm cách bày dòng thời gian ở Bảng việc.
//
// Hai thứ người dùng báo, đều về nhìn chứ không về số:
//   1. Khoảng hai tháng ép 62 cột vào cùng bề ngang, số ngày dính thành
//      "10111213" không đọc nổi.
//   2. Cuộn ngang sang tháng sau thì mất luôn cột tên việc.
//
// Nên bộ này đo BỀ RỘNG THẬT và VỊ TRÍ THẬT sau khi cuộn, chứ không dò chữ:
// dò chữ thì một bảng bị bóp méo vẫn đậu.
//
// KHÔNG chạy với project Supabase thật.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1500, height: 820 } });
  let hong = 0;
  const la = (t, ok, them = '') => {
    console.log(`${ok ? '✓' : '✗ HỎNG'} ${t}${them ? ' — ' + them : ''}`); if (!ok) hong++;
  };
  p.on('pageerror', (e) => la('không lỗi JS', false, e.message));

  await p.goto('http://localhost:5178/', { waitUntil: 'domcontentloaded' });
  await p.fill('input[type=email]', 'qt@ask.vn');
  await p.fill('input[type=password]', '123456');
  await p.click('button:has-text("Vào làm việc")');
  await p.waitForTimeout(2500);
  await p.goto('http://localhost:5178/#/bang-viec', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);

  // ---------- 1. mỗi ngày phải có đủ chỗ ----------
  const o = await p.evaluate(() => {
    const box = [...document.querySelectorAll('.overflow-x-auto')]
      .find((e) => e.scrollWidth > e.clientWidth + 4);
    if (!box) return null;
    // ô ngày = ô có đúng một số và nằm trong hàng tiêu đề
    const so = [...box.querySelectorAll('div')]
      .filter((e) => /^\d{1,2}$/.test((e.textContent || '').trim()) && e.children.length === 0);
    return {
      sw: box.scrollWidth, cw: box.clientWidth,
      rongNgay: so.length ? Math.round(so[0].getBoundingClientRect().width) : 0,
      soCot: so.length,
    };
  });
  la('bảng dài hơn khung nên CUỘN ĐƯỢC', !!o && o.sw > o.cw, o ? `${o.sw} > ${o.cw}` : 'không thấy khung');
  la('mỗi cột ngày rộng tối thiểu 24px', !!o && o.rongNgay >= 24,
     o ? `${o.rongNgay}px` : '');

  // ---------- 2. cuộn hết sang phải thì cột tên việc PHẢI còn ----------
  const truoc = await p.evaluate(() => {
    const e = [...document.querySelectorAll('div')]
      .find((x) => x.className.includes('truncate') && (x.textContent || '').trim());
    return e ? Math.round(e.getBoundingClientRect().left) : null;
  });
  await p.evaluate(() => {
    const box = [...document.querySelectorAll('.overflow-x-auto')]
      .find((e) => e.scrollWidth > e.clientWidth + 4);
    box.scrollLeft = box.scrollWidth;
  });
  await p.waitForTimeout(600);
  const sau = await p.evaluate(() => {
    const e = [...document.querySelectorAll('div')]
      .find((x) => x.className.includes('truncate') && (x.textContent || '').trim());
    return e ? Math.round(e.getBoundingClientRect().left) : null;
  });
  la('cột tên việc ĐỨNG YÊN khi cuộn ngang', truoc !== null && truoc === sau,
     `trước ${truoc}px, sau ${sau}px`);
  la('và vẫn nằm trong màn hình', sau !== null && sau > 0, `${sau}px`);

  // ---------- 3. nhãn tháng vẫn còn khi đã cuộn ----------
  const t = await p.locator('body').innerText();
  la('còn nhãn tháng để biết đang xem tháng nào', /Tháng \d+\/\d{4}/.test(t));

  console.log(hong ? `\n${hong} HỎNG` : '\nTất cả đậu');
  await b.close();
  process.exit(hong ? 1 : 0);
})();
