// Kiểm màn Agent của dự án bằng trình duyệt thật.
//
// CẦN: Postgres + PostgREST + cổng giả + Vite ở cổng 5178, với 11 migration,
// supabase/tests/seed_thu.sql và supabase/seed/chuan_skill.sql đã nạp.
// KHÔNG chạy với project Supabase thật: nó ghi vào CSDL.
//
const { chromium } = require('playwright');
const vao = async (p, ai) => {
  await p.goto('http://localhost:5178/', { waitUntil: 'networkidle' });
  await p.fill('input[type=email]', ai + '@ask.vn'); await p.fill('input[type=password]', '123456');
  await p.click('button:has-text("Vào làm việc")'); await p.waitForTimeout(2200);
  await p.goto('http://localhost:5178/#/agent', { waitUntil: 'networkidle' });
  await p.waitForTimeout(2500);
};
const dem = (t) => (t.match(/Nhân sự \d+\/\d+ vai trò đã có/) || ['KHÔNG'])[0];
const luongN = (t) => (t.match(/(\d+) luồng dùng được/) || [, '?'])[1];
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const loi = [];
  const moi = async () => {
    const p = await b.newPage({ viewport: { width: 1600, height: 1200 } });
    p.on('pageerror', e => loi.push(e.message));
    p.on('console', m => { if (m.type()==='error' && !/404|503/.test(m.text())) loi.push(m.text()); });
    return p;
  };

  // ---- quản lý dự án
  let p = await moi();
  await vao(p, 'ql');
  let t = await p.locator('main').innerText();
  console.log('tiêu đề:', /Agent của dự án/.test(t) ? '✓' : '✗');
  console.log('số thẻ agent:', await p.locator('button:text-is("Chọn tham gia")').count()
              + await p.locator('select[aria-label^="Người phụ trách"]').count());
  console.log('4 cụm nhóm:', ['Điều phối','SEO','Quảng cáo','Nội bộ'].every(n => t.includes(n)) ? '✓' : '✗');
  console.log('ban đầu:', dem(t), '· luồng =', luongN(t));
  console.log('nói rõ chưa chọn agent nào:', t.includes('Chưa chọn agent nào') ? '✓' : '✗');
  console.log('việc đang chạy hiện ra:', t.includes('Audit crawl toàn site') ? '✓' : '✗');

  // chọn Technical SEO (agent giữ 10 chuẩn)
  const i = (await p.locator('.font-medium').allInnerTexts()).findIndex(x => x.trim() === 'Technical SEO');
  const the = p.locator('button:text-is("Chọn tham gia")');
  // bấm đúng thẻ Technical SEO: tìm thẻ chứa tên đó
  await p.locator('div').filter({ hasText: /^Technical SEO/ }).last()
         .locator('button:text-is("Chọn tham gia")').first().click().catch(async () => {
    await the.nth(2).click();
  });
  await p.waitForTimeout(2500);
  t = await p.locator('main').innerText();
  console.log('sau khi chọn 1 agent:', dem(t), '· luồng =', luongN(t));
  console.log('luồng hiện mã bước thật:', /\d\.\d/.test(t) ? '✓' : '✗');

  // giao người phụ trách
  const sel = p.locator('select[aria-label^="Người phụ trách"]').first();
  const opts = await sel.locator('option').allInnerTexts();
  await sel.selectOption({ index: 1 });
  await p.waitForTimeout(2500);
  t = await p.locator('main').innerText();
  console.log('sau khi giao người:', dem(t));
  console.log('thẻ ghi tên người phụ trách:', /Phụ trách:/.test(t) ? '✓' : '✗');
  console.log('(người chọn được:', opts.slice(1,3).join(', ') + ')');
  await p.screenshot({ path: '/tmp/claude-0/s/042265866766/scratchpad/shots/agent-da.png', fullPage: true, scale: 'css' });
  await p.close();

  // ---- nhân viên: chỉ xem, không sửa
  p = await moi();
  await vao(p, 'nv');
  t = await p.locator('main').innerText();
  console.log('nhân viên — nút Chọn tham gia:', await p.locator('button:text-is("Chọn tham gia")').count());
  console.log('nhân viên — ô giao người:', await p.locator('select[aria-label^="Người phụ trách"]').count());
  console.log('nhân viên — có lời giải thích:', t.includes('việc của quản lý dự án') ? '✓' : '✗');
  console.log('nhân viên vẫn thấy agent đang tham gia:', t.includes('Đang tham gia') ? '✓' : '✗');
  console.log('nhân viên vẫn thấy luồng:', luongN(t));
  await p.close();

  console.log('lỗi JS:', loi.length ? loi.slice(0,3).join(' | ') : 'không có');
  await b.close();
})();
