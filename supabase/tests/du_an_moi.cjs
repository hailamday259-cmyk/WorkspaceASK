// Kiểm chuỗi: khách → dự án → la bàn / agent / phòng.
//
// CẦN: Postgres + PostgREST + cổng giả + Vite ở 5178, đủ 11 migration, có một
// khách chính thức và một dự án cũ chưa nối khách.
// KHÔNG chạy với project Supabase thật: nó ghi vào CSDL.
//
// PHẢI DỌN TRƯỚC MỖI LẦN CHẠY, vì nó tạo dự án ASKGRO và nối CUKY với khách:
//   delete from du_an where ma like 'ASKGRO%';
//   update du_an set khach_hang_id = null where ma in ('CUKY', 'DA-THU');
// Không dọn thì lần chạy sau báo hỏng ở "mã gợi ý" và "chưa có dự án nào" —
// hỏng vì dữ liệu còn sót, không phải vì sản phẩm sai.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1500, height: 1200 } });
  let hong = 0;
  const la = (t, ok, them = '') => {
    console.log(`${ok ? '✓' : '✗ HỎNG'} ${t}${them ? ' — ' + them : ''}`);
    if (!ok) hong++;
  };
  p.on('pageerror', e => la('không lỗi JS', false, e.message));
  const di = async (h) => { await p.evaluate((x) => { window.location.hash = x; }, h); await p.waitForTimeout(1800); };

  await p.goto('http://localhost:5178/', { waitUntil: 'domcontentloaded' });
  await p.fill('input[type=email]','qt@ask.vn'); await p.fill('input[type=password]','123456');
  await p.click('button:has-text("Vào làm việc")'); await p.waitForTimeout(2500);

  // --- từ Khách hàng bấm Mở, dù khách chưa có dự án ---
  await di('#/khach-hang'); await p.waitForTimeout(1200);
  const mo = p.locator('table tbody button:text-is("Mở")').first();
  la('nút Mở bấm được dù khách chưa có dự án', await mo.isEnabled());
  await mo.click(); await p.waitForTimeout(2000);
  la('sang đúng màn dự án và lọc theo khách',
     /khach=/.test(await p.evaluate(() => window.location.hash)),
     await p.evaluate(() => window.location.hash));
  let t = await p.locator('main').innerText();
  la('nói rõ đang lọc theo khách nào', /Đang chỉ xem dự án của khách/.test(t));
  la('báo khách chưa có dự án nào', /chưa có dự án nào/.test(t));

  // --- thêm dự án, khách đã chọn sẵn ---
  await p.locator('button:text-is("Thêm dự án")').click(); await p.waitForTimeout(700);
  const maO = p.locator('input[placeholder="ASKGRO"]');
  la('mã gợi ý sẵn từ tên khách', (await maO.inputValue()) === 'ASKGRO', await maO.inputValue());
  const tenO = p.locator('input[placeholder="SEO tổng thể 2026"]');
  await tenO.click(); await p.keyboard.type('SEO tổng thể 2026', { delay: 40 });
  la('gõ từng phím giữ đủ chữ', (await tenO.inputValue()) === 'SEO tổng thể 2026',
     await tenO.inputValue());
  await p.locator('[role=dialog] select').last().selectOption({ label: 'Nhân viên' });
  await p.locator('[role=dialog] button:text-is("Thêm dự án")').click();
  await p.waitForTimeout(2500);
  t = await p.locator('main').innerText();
  la('dự án mới hiện ra ngay', /SEO tổng thể 2026/.test(t));
  la('hết câu "chưa có dự án nào"', !/chưa có dự án nào/.test(t));

  // --- soát lỗi mã trùng ---
  // PHẢI gõ tay đúng mã đã có. Bản kiểm đầu chỉ mở hộp rồi bấm luôn, nhưng
  // hàm gợi ý đã tự tránh trùng và đưa ra ASKGRO2 — tức là nó làm đúng việc
  // của nó, còn phép kiểm thì kiểm nhầm thứ.
  await p.locator('button:text-is("Thêm dự án")').first().click(); await p.waitForTimeout(700);
  const maO2 = p.locator('input[placeholder="ASKGRO"]');
  await maO2.fill(''); await maO2.click();
  await p.keyboard.type('ASKGRO', { delay: 40 });
  await p.locator('[role=dialog] button:text-is("Thêm dự án")').click(); await p.waitForTimeout(600);
  t = await p.locator('[role=dialog]').innerText();
  la('mã trùng bị chặn ngay trên form', /đã có dự án khác dùng/.test(t), t.slice(0,80));
  la('mã trùng thì KHÔNG gửi lên CSDL', !/Đang lưu/.test(t));
  la('thiếu tên cũng bị chặn', /Chưa có tên dự án/.test(t));
  await p.locator('[role=dialog] button:text-is("Huỷ")').click(); await p.waitForTimeout(500);

  // --- dự án cũ chưa nối khách: mời nối, nối được ---
  await di('#/du-an');
  t = await p.locator('main').innerText();
  la('báo có dự án chưa nối khách', /dự án chưa nối với khách nào/.test(t));
  la('hiện cả tên khách ghi tay', /ghi tay: Askgroup/.test(t));
  const truoc = Number((t.match(/(\d+) dự án chưa nối với khách nào/) || [, '0'])[1]);
  await p.locator('select[aria-label^="Nối CUKY"]').selectOption({ index: 1 });
  await p.waitForTimeout(2200);
  t = await p.locator('main').innerText();
  const sau = Number((t.match(/(\d+) dự án chưa nối với khách nào/) || [, '0'])[1]);
  // Lời mời KHÔNG biến mất hẳn, vì seed còn một dự án khác cũng chưa nối —
  // nó phải còn. Thứ cần kiểm là số giảm đúng một, và CUKY rời danh sách.
  la('số dự án chưa nối giảm đúng một', sau === truoc - 1, `${truoc} → ${sau}`);
  la('CUKY rời khỏi danh sách chưa nối',
     !/Nối CUKY/.test(await p.locator('main').innerHTML()));
  la('bảng hiện tên khách ở cột Khách hàng',
     (await p.locator('table tbody').innerText()).includes('Askgroup'));

  // --- khách giờ đếm đúng ---
  await di('#/khach-hang');
  const bang = await p.locator('table tbody').innerText();
  la('cột La bàn hết "chưa có dự án"', !/chưa có dự án/.test(bang), bang.replace(/\n+/g,' | ').slice(0,140));

  // --- dự án mới chảy xuống các màn khác ---
  for (const [h, ten] of [['#/ho-so-du-an','La bàn'], ['#/agent','Agent'], ['#/phong-lam-viec','Phòng SEO']]) {
    await di(h);
    const x = await p.locator('main').innerText();
    la(`${ten} thấy dự án mới`, /SEO tổng thể 2026|ASKGRO/.test(x),
       /ASKGRO/.test(x) ? '' : x.replace(/\n+/g,' | ').slice(0,100));
  }
  await p.screenshot({ path: '/tmp/claude-0/s/042265866766/scratchpad/shots/duan.png', fullPage: true, scale: 'css' });
  console.log(hong ? `\nHỎNG ${hong} phép` : '\nĐẬU hết');
  await p.close(); await b.close();
  process.exit(hong ? 1 : 0);
})();
