// Màn duyệt đề xuất sửa văn skill.
//
// ĐỪNG CHẠY VỚI SUPABASE THẬT.
//
// Phép quan trọng nhất: bấm Áp thì chuan_skill đổi THẬT dưới CSDL, và quản lý
// bấm thì KHÔNG đổi được — chặn ở hàm CSDL chứ không phải ẩn nút.
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const P = 'psql -h /tmp -p 54399 -U postgres -d asktest -tAc';
const sql = (s) => execSync(`${P} "${s}"`).toString().trim().split('\n')[0].trim();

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
  await p.goto('http://localhost:5178/#/kaizen-ai', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2300);
}

(async () => {
  const C = sql("select ma from chuan_skill where dang_dung order by ma limit 1");
  sql('delete from de_xuat_skill');
  sql(`insert into de_xuat_skill (chuan_ma, van_cu, van_moi, ly_do)
       select '${C}', noi_dung,
              noi_dung || E'\\n- Mỗi số liệu phải kèm nguồn tra được.',
              'Ba lần soi thấy bài thiếu nguồn cho số liệu.'
         from chuan_skill where ma='${C}'`);
  const pbCu = Number(sql(`select phien_ban from chuan_skill where ma='${C}'`));

  const b = await chromium.launch({ args: ['--no-sandbox'] });

  // ---------- quản lý: xem được, KHÔNG áp được ----------
  let c = await b.newContext({ viewport: { width: 1320, height: 1100 } });
  let p = await c.newPage();
  await vao(p, 'ql@ask.vn');
  let chu = await p.locator('body').innerText();
  chot(/Đề xuất sửa văn skill/.test(chu), 'quản lý thấy mục đề xuất');
  chot(/1 chờ duyệt/.test(chu), 'đếm đúng số đề xuất chờ');
  await p.click(`button[aria-label="Xem khác biệt của ${C}"]`);
  await p.waitForTimeout(600);
  chot(await p.locator(`button[aria-label="Áp đề xuất ${C}"]`).count() === 0,
       'QUẢN LÝ KHÔNG THẤY NÚT ÁP');
  chot(/Chỉ quản trị mới duyệt được đề xuất/.test(await p.locator('body').innerText()),
       'và nói rõ vì sao');
  // Và CSDL chặn, không chỉ ẩn nút.
  const thu = await p.evaluate(async () => {
    const { data } = await window.__sb.from('de_xuat_skill').select('id').limit(1);
    const { error } = await window.__sb.rpc('ap_de_xuat_skill', { p_id: data[0].id });
    return error ? String(error.message).slice(0, 70) : null;
  });
  chot(thu !== null, 'và CSDL chặn quản lý áp', thu || 'KHÔNG CHẶN');
  chot(Number(sql(`select phien_ban from chuan_skill where ma='${C}'`)) === pbCu,
       'bước chuẩn vẫn nguyên phiên bản cũ', String(pbCu));
  await c.close();

  // ---------- quản trị ----------
  c = await b.newContext({ viewport: { width: 1340, height: 1250 } });
  p = await c.newPage();
  await vao(p, 'qt@ask.vn');
  await p.click(`button[aria-label="Xem khác biệt của ${C}"]`);
  await p.waitForTimeout(700);
  chu = await p.locator('[data-o="bang-so"]').innerText();
  chot(/Mỗi số liệu phải kèm nguồn tra được/.test(chu), 'bảng so hiện dòng được thêm');
  chot((await p.locator('body').innerText()).includes('+1 dòng'),
       'đếm đúng một dòng thêm');
  await p.screenshot({ path: '/tmp/claude-0/s/042265866766/scratchpad/dexuat.png', fullPage: true });

  // Từ chối trước, rồi dựng lại để thử áp.
  await p.click(`button[aria-label="Từ chối đề xuất ${C}"]`);
  await p.waitForTimeout(400);
  await p.fill(`input[aria-label="Lý do từ chối ${C}"]`, 'Bản mới bỏ mất luật cấm bịa.');
  await p.click('button:has-text("Xác nhận từ chối")');
  await p.waitForTimeout(2200);
  chot(sql("select trang_thai from de_xuat_skill limit 1") === 'tu_choi',
       'từ chối ghi xuống CSDL');
  chot(sql("select ly_do_tu_choi from de_xuat_skill limit 1").includes('cấm bịa'),
       'lý do từ chối được giữ lại cho lượt sau');
  chot(Number(sql(`select phien_ban from chuan_skill where ma='${C}'`)) === pbCu,
       'từ chối thì bước chuẩn không đổi');

  sql('delete from de_xuat_skill');
  sql(`insert into de_xuat_skill (chuan_ma, van_cu, van_moi, ly_do)
       select '${C}', noi_dung, noi_dung || E'\\n- Mỗi số liệu phải kèm nguồn tra được.',
              'Thử áp.' from chuan_skill where ma='${C}'`);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2300);
  await p.click(`button[aria-label="Xem khác biệt của ${C}"]`);
  await p.waitForTimeout(500);
  await p.click(`button[aria-label="Áp đề xuất ${C}"]`);
  await p.waitForTimeout(2400);
  const pbSau = Number(sql(`select phien_ban from chuan_skill where ma='${C}'`));
  chot(pbSau === pbCu + 1, 'ÁP THÌ BƯỚC CHUẨN ĐỔI THẬT, phiên bản tăng',
       `${pbCu} → ${pbSau}`);
  chot(sql(`select case when noi_dung like '%nguồn tra được%' then 'có' else 'không' end
            from chuan_skill where ma='${C}'`) === 'có', 'văn mới đã vào bước chuẩn');
  chot(sql("select trang_thai from de_xuat_skill limit 1") === 'da_ap',
       'đề xuất chuyển sang đã áp');

  await b.close();
  sql('delete from de_xuat_skill');
  console.log(hong ? `\n${hong} HỎNG / ${dau} đậu` : `\nTất cả đậu (${dau})`);
  process.exit(hong ? 1 : 0);
})();
