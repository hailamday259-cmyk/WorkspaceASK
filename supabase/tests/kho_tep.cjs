// Kiểm màn Kho tệp.
//
// ĐỪNG CHẠY VỚI SUPABASE THẬT.
//
// Điểm quan trọng nhất: nhân viên phòng SEO KHÔNG thấy tệp phòng Digital, và
// không phải vì giao diện lọc — mà vì CSDL không trả về. Bộ kiểm gọi thẳng
// supabase-js từ trong trang, bỏ qua mọi lớp lọc của React, để chứng minh
// điều đó.
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const P = 'psql -h /tmp -p 54399 -U postgres -d asktest -tAc';
const sql = (s) => execSync(`${P} "${s}"`).toString().trim();

let dau = 0, hong = 0;
const chot = (ok, ten, them = '') => {
  if (ok) { dau++; console.log(`✓ ${ten}${them ? ' — ' + them : ''}`); }
  else { hong++; console.log(`✗ HỎNG ${ten}${them ? ' — ' + them : ''}`); }
};

async function vao(p, email) {
  await p.goto('http://localhost:5178/', { waitUntil: 'domcontentloaded' });
  await p.fill('input[type=email]', email);
  await p.fill('input[type=password]', '123456');
  await p.click('button:has-text("Vào làm việc")');
  await p.waitForTimeout(2500);
  await p.goto('http://localhost:5178/#/kho-tep', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2300);
}
const tenTep = (p) => p.locator('[data-o="ds-tep"] tr td:first-child')
  .allInnerTexts().then((a) => a.join(' | '));

(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });

  // Chỉ ba tài khoản đăng nhập được ở máy dựng bản mẫu, và email đăng nhập
  // KHÔNG trùng email trong bảng nguoi:
  //   ql@ask.vn → ql2@vi-du.vn, quản lý, phòng SEO
  //   nv@ask.vn → nv2@vi-du.vn, nhân viên, phòng Digital
  //   qt@ask.vn → qt2@vi-du.vn, quản trị
  // Quyền của chi_xem đã đo thẳng bằng SQL ở mức CSDL, không đo lại ở đây.

  // ---------- quản lý phòng SEO ----------
  let c = await b.newContext({ viewport: { width: 1320, height: 1000 } });
  let p = await c.newPage();
  await vao(p, 'ql@ask.vn');
  let ds = await tenTep(p);
  chot(/bao-cao-seo/.test(ds) && /checklist-seo/.test(ds), 'người phòng SEO thấy tệp phòng mình', ds);
  chot(!/ke-hoach-ads/.test(ds) && !/hop-dong/.test(ds),
       'NGƯỜI PHÒNG SEO KHÔNG THẤY TỆP PHÒNG DIGITAL', ds);
  // Và không phải do React lọc: hỏi thẳng CSDL từ trong trang.
  const thang = await p.evaluate(async () => {
    const { data } = await window.__sb.from('tep').select('ten,phong_ban_ma');
    return (data || []).map((t) => t.phong_ban_ma).join(',');
  });
  chot(thang === 'seo,seo', 'gọi thẳng CSDL cũng chỉ trả tệp phòng SEO', thang || '(rỗng)');
  chot(await p.locator('select[aria-label="Lọc theo phòng"]').count() === 0,
       'người không phải quản trị không có ô chọn phòng khác');
  await c.close();

  // ---------- nhân viên Digital ----------
  c = await b.newContext({ viewport: { width: 1320, height: 1000 } });
  p = await c.newPage();
  await vao(p, 'nv@ask.vn');
  ds = await tenTep(p);
  chot(/ke-hoach-ads/.test(ds) && !/bao-cao-seo/.test(ds),
       'nhân viên Digital chỉ thấy tệp Digital', ds);
  chot(/chỉ lưu trữ/.test(await p.locator('body').innerText()),
       'tệp PDF ghi rõ AI không đọc được, không hứa suông');
  await c.close();

  // ---------- quản trị ----------
  c = await b.newContext({ viewport: { width: 1340, height: 1100 } });
  p = await c.newPage();
  await vao(p, 'qt@ask.vn');
  ds = await tenTep(p);
  const soCsdl = Number(sql('select count(*) from tep'));
  chot((await p.locator('[data-o="ds-tep"] tr').count()) === soCsdl,
       'quản trị thấy tệp mọi phòng', `${soCsdl} tệp`);
  chot(await p.locator('select[aria-label="Lọc theo phòng"]').count() === 1,
       'quản trị có ô lọc theo phòng');
  await p.selectOption('select[aria-label="Lọc theo phòng"]',
    { label: 'Digital Marketing' });
  await p.waitForTimeout(500);
  ds = await tenTep(p);
  chot(/ke-hoach-ads/.test(ds) && !/bao-cao-seo/.test(ds), 'lọc phòng chạy đúng', ds);
  await p.screenshot({ path: '/tmp/claude-0/s/042265866766/scratchpad/khotep.png', fullPage: true });

  // ---------- xếp phòng cho người ----------
  await p.goto('http://localhost:5178/#/nguoi-dung', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2300);
  const truoc = sql("select coalesce(phong_ban_ma,'—') from nguoi where email='ngoai@vi-du.vn'");
  await p.selectOption('select[aria-label="Phòng ban của ngoai@vi-du.vn"]', 'san_pham');
  await p.waitForTimeout(2200);
  const sau = sql("select coalesce(phong_ban_ma,'—') from nguoi where email='ngoai@vi-du.vn'");
  chot(truoc === '—' && sau === 'san_pham', 'quản trị xếp được phòng cho người, ghi xuống CSDL',
       `${truoc} → ${sau}`);

  await b.close();
  sql("update nguoi set phong_ban_ma=null where email='ngoai@vi-du.vn'");
  console.log(hong ? `\n${hong} HỎNG / ${dau} đậu` : `\nTất cả đậu (${dau})`);
  process.exit(hong ? 1 : 0);
})();
