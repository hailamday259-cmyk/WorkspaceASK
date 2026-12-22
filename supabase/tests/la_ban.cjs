// Kiểm màn La bàn dự án bằng trình duyệt thật.
//
// CẦN: Postgres + PostgREST + cổng giả + Vite ở cổng 5178, với 10 migration và
// 5 tài khoản thử. KHÔNG chạy với project Supabase thật: nó ghi vào CSDL.
//
const { chromium } = require('playwright');
const vao = async (p, ai) => {
  await p.goto('http://localhost:5178/', { waitUntil: 'networkidle' });
  await p.fill('input[type=email]', ai + '@ask.vn');
  await p.fill('input[type=password]', '123456');
  await p.click('button:has-text("Vào làm việc")');
  await p.waitForTimeout(2200);
  await p.goto('http://localhost:5178/#/ho-so-du-an', { waitUntil: 'networkidle' });
  await p.waitForTimeout(2200);
};
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const loi = [];
  const moi = async () => {
    const p = await b.newPage({ viewport: { width: 1500, height: 1100 } });
    p.on('pageerror', e => loi.push(e.message));
    p.on('console', m => { if (m.type()==='error' && !/404|503/.test(m.text())) loi.push(m.text()); });
    return p;
  };

  // ---- nhân viên
  let p = await moi();
  await vao(p, 'nv');
  let t = await p.locator('main').innerText();
  console.log('tiêu đề:', /La bàn dự án/.test(t) ? '✓' : '✗');
  console.log('đếm ban đầu:', (t.match(/\d+ đã duyệt[\s\S]{0,40}?\d+ nháp/) || ['KHÔNG THẤY'])[0].replace(/\n/g,' '));
  console.log('số thẻ mục:', await p.locator('p.font-mono:text-matches("C-DA-")').count());
  console.log('số dòng bảng:', await p.locator('table tbody tr').count());

  // điền một mục rồi gửi duyệt
  await p.locator('button:text-is("Sửa")').first().click();
  await p.waitForTimeout(500);
  await p.locator('textarea').first().fill('Mục tiêu: tăng đơn hàng từ tìm kiếm.');
  await p.click('button:has-text("Gửi duyệt")');
  await p.waitForTimeout(2500);
  t = await p.locator('main').innerText();
  console.log('sau khi gửi duyệt:', (t.match(/\d+ đã duyệt[\s\S]{0,40}?\d+ nháp/) || ['KHÔNG'])[0].replace(/\n/g,' '));
  console.log('thẻ có nhãn "có nháp":', t.includes('có nháp') ? '✓' : '✗');
  console.log('KHÔNG hé nội dung nháp ra thẻ:', t.includes('tăng đơn hàng từ tìm kiếm') ? '✗ BỊ HÉ' : '✓');
  console.log('nhân viên KHÔNG có nút Duyệt:', await p.locator('button:text-is("Duyệt")').count() === 0 ? '✓' : '✗ CÓ');
  await p.close();

  // ---- quản lý duyệt
  p = await moi();
  await vao(p, 'ql');
  await p.locator('button:text-is("Sửa")').first().click();
  await p.waitForTimeout(600);
  const coDuyet = await p.locator('button:text-is("Duyệt")').count();
  console.log('quản lý thấy nút Duyệt:', coDuyet > 0 ? '✓' : '✗');
  if (coDuyet) { await p.locator('button:text-is("Duyệt")').first().click(); await p.waitForTimeout(2500); }
  t = await p.locator('main').innerText();
  console.log('sau khi duyệt:', (t.match(/\d+ đã duyệt[\s\S]{0,40}?\d+ nháp/) || ['KHÔNG'])[0].replace(/\n/g,' '));
  console.log('nội dung đã duyệt HIỆN ra thẻ:', t.includes('tăng đơn hàng từ tìm kiếm') ? '✓' : '✗');
  console.log('bảng có "Đã duyệt":', t.includes('Đã duyệt') ? '✓' : '✗');
  await p.screenshot({ path: '/tmp/claude-0/s/042265866766/scratchpad/shots/la-ban.png', fullPage: true, scale: 'css' });
  await p.close();

  // ---- chỉ xem
  p = await moi();
  await vao(p, 'cx');
  t = await p.locator('main').innerText();
  console.log('chỉ xem — số nút Sửa:', await p.locator('button:text-is("Sửa")').count());
  console.log('chỉ xem — có lời giải thích:', t.includes('chỉ xem nên không sửa') ? '✓' : '✗');
  console.log('chỉ xem vẫn thấy nội dung đã duyệt:', t.includes('tăng đơn hàng từ tìm kiếm') ? '✓' : '✗');
  await p.close();

  console.log('lỗi JS:', loi.length ? loi.slice(0,3).join(' | ') : 'không có');
  await b.close();
})();
