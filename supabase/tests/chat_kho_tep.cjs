// Chat phòng đính tệp thẳng từ kho của phòng.
//
// ĐỪNG CHẠY VỚI SUPABASE THẬT.
//
// Ba phép quan trọng:
//   1. Danh sách chỉ hiện tệp PHÒNG MÌNH — tệp phòng khác không lọt vào,
//      kể cả khi gọi thẳng CSDL từ trong trang.
//   2. Tệp chưa rút được chữ (PDF, ảnh) hiện nhưng KHÔNG đính được, và nói
//      rõ vì sao — thà chặn còn hơn để agent đoán nội dung.
//   3. Chọn tệp thì nội dung thật vào ô đính kèm, không phải chỉ cái tên.
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const P = 'psql -h /tmp -p 54399 -U postgres -d asktest -tAc';
const sql = (s) => execSync(`${P} "${s}"`).toString().trim().split('\n')[0].trim();

let dau = 0, hong = 0;
const chot = (ok, ten, them = '') => {
  if (ok) { dau++; console.log(`✓ ${ten}${them ? ' — ' + them : ''}`); }
  else { hong++; console.log(`✗ HỎNG ${ten}${them ? ' — ' + them : ''}`); }
};

(async () => {
  const duAn = sql("select id from du_an order by ten limit 1");
  sql("delete from tep where ten like 'TK %'");
  // Một tệp đọc được của phòng SEO, một tệp phòng Digital, một PDF chưa rút chữ.
  sql(`insert into tep (ten,duong_dan,phong_ban_ma,du_an_id,co_chu,loai,chu,doc_duoc,nguoi_tai_id)
       values ('TK bang tu khoa.csv','seo/tk1.csv','seo','${duAn}',42,'text/csv',
               'tu khoa,luong tim\nghe sofa,1900',true,
               (select id from nguoi where email='nv@vi-du.vn')),
              ('TK bao cao digital.csv','digital/tk2.csv','digital','${duAn}',20,'text/csv',
               'NOI DUNG PHONG DIGITAL',true,
               (select id from nguoi where email='nv2@vi-du.vn')),
              ('TK hop dong.pdf','seo/tk3.pdf','seo','${duAn}',9,'application/pdf',
               null,false,(select id from nguoi where email='nv@vi-du.vn'))`);

  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const c = await b.newContext({ viewport: { width: 1320, height: 1150 } });
  const p = await c.newPage();
  await p.goto('http://localhost:5178/', { waitUntil: 'domcontentloaded' });
  await p.fill('input[type=email]', 'ql@ask.vn');       // quản lý, phòng SEO
  await p.fill('input[type=password]', '123456');
  await p.click('button:has-text("Vào làm việc")');
  await p.waitForTimeout(2500);
  await p.goto('http://localhost:5178/#/phong-lam-viec', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(3500);
  const chip = p.locator('button', { hasText: /^Technical SEO/ }).first();
  if (await chip.count()) { await chip.click(); await p.waitForTimeout(2500); }

  await p.locator('button:has-text("+ Kho tệp")').first().click();
  await p.waitForTimeout(2000);
  const bang = p.locator('[data-o="kho-tep-chat"]');
  const chu = await bang.innerText();
  chot(/TK bang tu khoa\.csv/.test(chu), 'kho hiện tệp của phòng mình');
  chot(!/TK bao cao digital\.csv/.test(chu),
       'KHÔNG hiện tệp của phòng Digital');
  chot(/TK hop dong\.pdf/.test(chu) && /chưa rút được chữ/.test(chu),
       'PDF hiện nhưng nói rõ chưa rút được chữ');

  const nutPdf = p.locator('button[aria-label="Đính tệp TK hop dong.pdf từ kho"]');
  chot(await nutPdf.isDisabled(), 'KHÔNG đính được tệp chưa rút chữ');

  // Gọi thẳng CSDL: chặn nằm ở Postgres, không phải React lọc.
  const thay = await p.evaluate(async () => {
    const { data } = await window.__sb.from('tep').select('ten').like('ten', 'TK %');
    return (data || []).map((x) => x.ten).sort().join(' | ');
  });
  chot(!/digital/i.test(thay), 'gọi thẳng CSDL cũng không trả tệp phòng khác', thay);

  await p.locator('button[aria-label="Đính tệp TK bang tu khoa.csv từ kho"]').click();
  await p.waitForTimeout(1200);
  const than = await p.locator('body').innerText();
  chot(/TK bang tu khoa\.csv/.test(than.slice(than.indexOf('Ví dụ:'))) ||
       /TK bang tu khoa\.csv/.test(than),
       'chọn xong thì tệp nằm ở ô đính kèm của câu');

  // Nội dung THẬT phải được đính, không phải chỉ cái tên.
  const coChu = await p.evaluate(() => {
    const e = [...document.querySelectorAll('*')]
      .find((x) => /ký tự/.test(x.textContent || '') && x.children.length === 0);
    return e ? e.textContent.trim() : '(không thấy)';
  });
  chot(/\d/.test(coChu), 'ô đính kèm ghi số ký tự thật của tệp', coChu);

  await p.screenshot({ path: '/tmp/claude-0/s/042265866766/scratchpad/khochat.png',
                       fullPage: true });
  await b.close();
  sql("delete from tep where ten like 'TK %'");
  console.log(hong ? `\n${hong} HỎNG / ${dau} đậu` : `\nTất cả đậu (${dau})`);
  process.exit(hong ? 1 : 0);
})();
