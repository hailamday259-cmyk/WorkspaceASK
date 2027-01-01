// Kiểm màn Hàng đợi agent.
//
// ĐỪNG CHẠY VỚI SUPABASE THẬT.
//
// Điểm quan trọng nhất: CỬA AN TOÀN chỉ quản trị mở được. Quản lý duyệt được
// từng việc (phạm vi hẹp, những việc đang thấy) nhưng KHÔNG bật được cờ tự
// chạy của một bước chuẩn (phạm vi rộng, mọi việc gắn bước đó về sau).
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
  await p.goto('http://localhost:5178/#/hang-doi', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2300);
}

(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });

  // ---------- nhân viên: xem được, không duyệt được ----------
  let c = await b.newContext({ viewport: { width: 1280, height: 1000 } });
  let p = await c.newPage();
  await vao(p, 'nv@ask.vn');
  let chu = await p.locator('body').innerText();
  chot(/Hàng đợi agent/.test(chu), 'nhân viên xem được hàng đợi');
  chot(/Chỉ quản trị hoặc quản lý mới duyệt/.test(chu), 'nói rõ nhân viên không duyệt được');
  chot(await p.locator('button:has-text("Chạy một lượt ngay")').count() === 0,
       'nhân viên không thấy nút chạy');
  chot(await p.locator('button[aria-label^="Bật tắt tự chạy"]').count() === 0,
       'nhân viên không thấy cửa an toàn');
  await c.close();

  // ---------- quản lý: duyệt được việc, KHÔNG bật được cờ ----------
  c = await b.newContext({ viewport: { width: 1280, height: 1000 } });
  p = await c.newPage();
  await vao(p, 'ql@ask.vn');
  chu = await p.locator('body').innerText();
  chot(await p.locator('button:has-text("Chạy một lượt ngay")').count() === 1,
       'quản lý thấy nút chạy');
  chot(await p.locator('button[aria-label^="Bật tắt tự chạy"]').count() === 0,
       'QUẢN LÝ KHÔNG THẤY CỬA AN TOÀN');
  // Và CSDL cũng chặn, không chỉ ẩn nút.
  const thu = await p.evaluate(async () => {
    const { data, error } = await window.__sb.from('chuan_skill')
      .update({ tu_chay_duoc: true }).eq('tu_chay_duoc', false).select('ma');
    return { loi: error ? String(error.message).slice(0, 80) : null, so: (data || []).length };
  });
  chot(thu.loi !== null || thu.so === 0, 'và CSDL chặn quản lý bật cờ', thu.loi || `${thu.so} dòng`);
  await c.close();

  // ---------- quản trị ----------
  sql(`delete from hang_doi_agent`);
  c = await b.newContext({ viewport: { width: 1340, height: 1250 } });
  p = await c.newPage();
  await vao(p, 'qt@ask.vn');
  chot(await p.locator('button[aria-label^="Bật tắt tự chạy"]').count() > 0,
       'quản trị thấy cửa an toàn');
  chu = await p.locator('body').innerText();
  chot(/mọi việc gắn bước đó từ nay về sau/.test(chu),
       'cảnh báo nói rõ bật cờ ảnh hưởng tới việc về sau');
  chot(/Hàng đợi đang trống/.test(chu), 'hàng đợi trống thì nói rõ');

  // Xếp việc vào bằng SQL rồi tải lại — tránh gọi model thật.
  sql(`select xep_viec_vao_hang_doi()`);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2300);
  const soDong = await p.locator('[data-o="ds-hang-doi"] tr').count();
  const soCsdl = Number(sql(`select count(*) from hang_doi_agent`));
  chot(soDong === soCsdl && soCsdl > 0, 'số dòng hàng đợi khớp CSDL',
       `màn ${soDong} / csdl ${soCsdl}`);
  chu = await p.locator('body').innerText();
  chot(/Cần duyệt/.test(chu), 'việc chưa bật cờ hiện là Cần duyệt');

  // Duyệt một việc: chọn rồi bấm.
  const ten = sql(`select v.ten from hang_doi_agent h join viec v on v.id=h.viec_id
                   where h.trang_thai='can_duyet' order by h.tao_luc limit 1`);
  await p.click(`input[aria-label="Chọn ${ten}"]`);
  await p.click('button:has-text("Duyệt")');
  await p.waitForTimeout(2200);
  const daCho = Number(sql(`select count(*) from hang_doi_agent where trang_thai='cho'`));
  chot(daCho === 1, 'duyệt một việc thì CSDL đổi sang chờ tới lượt', `${daCho} việc`);

  // Bật cờ một bước: phải ghi xuống CSDL thật.
  const truoc = Number(sql(`select count(*) from chuan_skill where tu_chay_duoc`));
  const ma = sql(`select ma from chuan_skill where dang_dung and not tu_chay_duoc order by ma limit 1`);
  await p.click(`button[aria-label="Bật tắt tự chạy cho ${ma}"]`);
  await p.waitForTimeout(2200);
  const sau = Number(sql(`select count(*) from chuan_skill where tu_chay_duoc`));
  chot(sau === truoc + 1, 'quản trị bật được cờ, ghi xuống CSDL', `${truoc} → ${sau}`);
  chot(/Đã BẬT tự chạy/.test(await p.locator('body').innerText()),
       'và nói rõ hệ quả sau khi bật');

  await b.close();
  sql(`update chuan_skill set tu_chay_duoc=false where ma='${ma}'`);
  sql(`delete from hang_doi_agent`);
  console.log(hong ? `\n${hong} HỎNG` : `\nTất cả đậu (${dau})`);
  process.exit(hong ? 1 : 0);
})();
