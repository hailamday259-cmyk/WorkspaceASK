// Kiểm xoá dự án và xoá khách hàng, chỉ quyền quản trị.
//
// Hai lệnh này khác hẳn nhau về sức tàn phá, và bộ kiểm phải chốt đúng chỗ
// khác nhau đó:
//
//  - Xoá DỰ ÁN kéo theo 6 bảng (viec, kpi, phien_chat, ho_so_du_an,
//    agent_du_an, thanh_vien_du_an) — tất cả đều "on delete cascade". Nên
//    bộ này dựng một dự án có 3 việc và 1 đoạn chat, rồi đòi hộp xác nhận
//    phải NÓI ĐÚNG con số trước khi xoá, và đòi phải GÕ TÊN mới bấm được.
//  - Xoá KHÁCH thì dự án KHÔNG mất (khach_hang_id là "on delete set null").
//    Đòi hộp nói đúng điều đó, kẻo người ta tưởng mất sạch dự án của khách.
//
// Và chốt rằng tài khoản quản lý KHÔNG thấy nút xoá nào: RLS có chặn, nhưng
// để nút hiện rồi báo lỗi thì người dùng tưởng app hỏng.
//
// KHÔNG chạy với project Supabase thật.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  let hong = 0;
  const la = (t, ok, them = '') => {
    console.log(`${ok ? '✓' : '✗ HỎNG'} ${t}${them ? ' — ' + them : ''}`); if (!ok) hong++;
  };

  const vao = async (email) => {
    const p = await b.newPage({ viewport: { width: 1500, height: 1000 } });
    p.on('pageerror', (e) => la('không lỗi JS', false, e.message));
    await p.goto('http://localhost:5178/', { waitUntil: 'domcontentloaded' });
    await p.fill('input[type=email]', email);
    await p.fill('input[type=password]', '123456');
    await p.click('button:has-text("Vào làm việc")');
    await p.waitForTimeout(2800);
    return p;
  };

  // ---------- 1. quản lý KHÔNG thấy nút xoá ----------
  let p = await vao('ql@ask.vn');
  await p.goto('http://localhost:5178/#/du-an', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2200);
  la('quản lý KHÔNG thấy nút xoá dự án',
     (await p.locator('button[aria-label^="Xoá dự án"]').count()) === 0);
  await p.goto('http://localhost:5178/#/khach-hang', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2200);
  la('quản lý KHÔNG thấy nút xoá khách',
     (await p.locator('button[aria-label^="Xoá khách"]').count()) === 0);
  await p.close();

  // ---------- 2. quản trị xoá dự án ----------
  p = await vao('qt@ask.vn');
  await p.goto('http://localhost:5178/#/du-an', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);
  la('quản trị THẤY nút xoá dự án',
     (await p.locator('button[aria-label^="Xoá dự án"]').count()) > 0);

  await p.locator('button[aria-label="Xoá dự án Du an se bi xoa"]').click();
  await p.waitForTimeout(1200);
  let t = await p.locator('[role=dialog]').innerText();
  la('hộp nêu đúng số việc sẽ mất', /3\s*\n?\s*việc bị xoá theo/.test(t),
     t.match(/\d+\s*\n?\s*việc bị xoá theo/)?.[0]?.replace(/\n/g, ' '));
  la('hộp nêu cả đoạn chat sẽ mất', /1\s*\n?\s*đoạn chat bị xoá theo/.test(t));
  la('hộp cảnh báo không lấy lại được', /không lấy lại được/i.test(t));

  const nut = p.locator('[role=dialog] button:has-text("Xoá dự án")');
  la('CHƯA gõ tên thì nút xoá KHOÁ', await nut.isDisabled());
  await p.locator('[role=dialog] input').fill('Du an se bi xo');
  la('gõ SAI tên thì vẫn khoá', await nut.isDisabled());
  await p.locator('[role=dialog] input').fill('Du an se bi xoa');
  la('gõ ĐÚNG tên thì mở khoá', await nut.isEnabled());

  await nut.click();
  await p.waitForTimeout(2500);
  t = await p.locator('body').innerText();
  la('dự án biến mất khỏi danh sách', !/Du an se bi xoa/.test(t));

  // ---------- 3. hộp xoá khách nói đúng là dự án KHÔNG mất ----------
  await p.goto('http://localhost:5178/#/khach-hang', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);
  la('quản trị THẤY nút xoá khách',
     (await p.locator('button[aria-label^="Xoá khách"]').count()) > 0);
  await p.locator('button[aria-label^="Xoá khách"]').first().click();
  await p.waitForTimeout(1200);
  t = await p.locator('[role=dialog]').innerText();
  la('hộp nói rõ dự án KHÔNG bị xoá', /KHÔNG bị xoá/.test(t));
  la('xoá khách KHÔNG đòi gõ tên', (await p.locator('[role=dialog] input').count()) === 0);
  la('và nút xoá khách bấm được ngay',
     await p.locator('[role=dialog] button:has-text("Xoá khách hàng")').isEnabled());

  console.log(hong ? `\n${hong} HỎNG` : '\nTất cả đậu');
  await b.close();
  process.exit(hong ? 1 : 0);
})();
