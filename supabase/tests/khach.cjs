// Kiểm màn Khách hàng bằng trình duyệt thật.
//
// CẦN: Postgres + PostgREST + cổng giả + Vite ở cổng 5178, với 11 migration và
// supabase/tests/seed_thu.sql đã nạp.
// KHÔNG chạy với project Supabase thật: nó ghi vào CSDL.
//
const { chromium } = require('playwright');
const vao = async (p, ai, dich = '#/khach-hang') => {
  await p.goto('http://localhost:5178/', { waitUntil: 'networkidle' });
  await p.fill('input[type=email]', ai + '@ask.vn'); await p.fill('input[type=password]', '123456');
  await p.click('button:has-text("Vào làm việc")'); await p.waitForTimeout(2200);
  await p.goto('http://localhost:5178/' + dich, { waitUntil: 'networkidle' });
  await p.waitForTimeout(2500);
};
const so = (t, nhan) => { const m = t.match(new RegExp(nhan + '\\s*\\n?\\s*(\\d+)')); return m ? m[1] : '?'; };
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const loi = [];
  const moi = async () => {
    const p = await b.newPage({ viewport: { width: 1600, height: 1200 } });
    p.on('pageerror', e => loi.push(e.message));
    p.on('console', m => { if (m.type()==='error' && !/404|503/.test(m.text())) loi.push(m.text()); });
    return p;
  };

  // ---- nút "Hợp đồng & dịch vụ" ở màn Dự án
  let p = await moi();
  await vao(p, 'ql', '#/du-an');
  await p.click('button:has-text("Hợp đồng")');
  await p.waitForTimeout(1500);
  console.log('nút Hợp đồng & dịch vụ dẫn đúng:', p.url().includes('khach-hang') ? '✓' : '✗ ' + p.url());
  let t = await p.locator('main').innerText();
  console.log('màn trống nói rõ:', t.includes('Chưa có khách hàng nào') ? '✓' : '✗');

  // ---- nhân viên gửi duyệt
  await p.close(); p = await moi();
  await vao(p, 'nv');
  await p.click('button:has-text("Thêm khách hàng")');
  await p.waitForTimeout(600);
  let nut = await p.locator('div[role=dialog] button:has-text("Gửi quản lý duyệt")').count();
  console.log('nhân viên thấy nút "Gửi quản lý duyệt":', nut ? '✓' : '✗');
  await p.fill('div[role=dialog] input >> nth=0', 'Sàn gỗ Phương Nam');
  await p.fill('div[role=dialog] input >> nth=1', 'Sàn gỗ');
  await p.fill('div[role=dialog] input >> nth=3', 'Nội thất, Sàn gỗ, Cửa gỗ');
  await p.click('div[role=dialog] button:has-text("Duy trì")');
  await p.click('div[role=dialog] button:has-text("Gửi quản lý duyệt")');
  await p.waitForTimeout(2500);
  t = await p.locator('main').innerText();
  console.log('khách hiện ra:', t.includes('Sàn gỗ Phương Nam') ? '✓' : '✗');
  console.log('ở trạng thái Chờ duyệt:', t.includes('Chờ duyệt') ? '✓' : '✗');
  console.log('mã khách tự sinh:', (t.match(/kh\d{4}/) || ['✗'])[0]);
  console.log('gói ngành hiện đủ:', t.includes('Nội thất · Sàn gỗ · Cửa gỗ') ? '✓' : '✗');
  console.log('La bàn ghi "chưa có dự án":', t.includes('chưa có dự án') ? '✓' : '✗');
  console.log('nhân viên KHÔNG có nút Duyệt:', await p.locator('button:text-is("Duyệt")').count() === 0 ? '✓' : '✗');
  await p.close();

  // ---- quản lý: thêm thẳng + duyệt
  p = await moi();
  await vao(p, 'ql');
  await p.click('button:has-text("Thêm khách hàng")');
  await p.waitForTimeout(600);
  console.log('quản lý thấy nút "Thêm khách hàng" trong hộp:',
    await p.locator('div[role=dialog] button:has-text("Thêm khách hàng")').count() ? '✓' : '✗');
  await p.fill('div[role=dialog] input >> nth=0', 'Công ty Hồng Sâm');
  await p.click('div[role=dialog] button:has-text("Dự án đẩy")');
  await p.click('div[role=dialog] button:has-text("Thêm khách hàng")');
  await p.waitForTimeout(2500);
  t = await p.locator('main').innerText();
  console.log('quản lý thêm vào thẳng Chính thức:', t.includes('Chính thức') ? '✓' : '✗');
  // duyệt khách của nhân viên
  const d = p.locator('button:text-is("Duyệt")');
  console.log('quản lý thấy nút Duyệt:', await d.count() ? '✓' : '✗');
  if (await d.count()) { await d.first().click(); await p.waitForTimeout(2500); }
  // Soi TRONG BẢNG, không soi cả màn: thẻ thống kê cũng mang nhãn "Chờ duyệt",
  // nên lần đầu phép kiểm này báo hỏng oan trong khi CSDL đã duyệt đúng.
  const bang = await p.locator('table tbody').innerText();
  console.log('sau khi duyệt, bảng hết Chờ duyệt:', bang.includes('Chờ duyệt') ? '✗ vẫn còn' : '✓');
  console.log('cả hai khách đều Chính thức:',
    (bang.match(/Chính thức/g) || []).length === 2 ? '✓' : '✗');

  // ---- tìm bỏ dấu + lọc
  await p.fill('input[aria-label="Tìm khách hàng"]', 'san go');
  await p.waitForTimeout(800);
  t = await p.locator('main').innerText();
  console.log('tìm bỏ dấu "san go" ra Sàn gỗ:', t.includes('Sàn gỗ Phương Nam') ? '✓' : '✗');
  console.log('và ẩn khách kia:', t.includes('Hồng Sâm') ? '✗ vẫn hiện' : '✓');
  await p.fill('input[aria-label="Tìm khách hàng"]', '');
  await p.waitForTimeout(600);
  await p.click('button:has-text("Duy trì")');
  await p.waitForTimeout(800);
  t = await p.locator('main').innerText();
  console.log('lọc dịch vụ "Duy trì":', t.includes('Sàn gỗ Phương Nam') && !t.includes('Hồng Sâm') ? '✓' : '✗');
  await p.screenshot({ path: '/tmp/claude-0/s/042265866766/scratchpad/shots/khach.png', fullPage: true, scale: 'css' });
  await p.close();

  console.log('lỗi JS:', loi.length ? loi.slice(0,3).join(' | ') : 'không có');
  await b.close();
})();
