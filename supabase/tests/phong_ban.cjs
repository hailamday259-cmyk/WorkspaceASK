// Kiểm màn Phòng ban.
//
// ĐỪNG CHẠY VỚI SUPABASE THẬT. Nó thêm và xoá phòng.
//
// Ba điều phải chốt:
//  1. CHỈ QUẢN TRỊ SỬA ĐƯỢC, và chặn ở CSDL chứ không chỉ ẩn nút — bộ kiểm
//     gọi thẳng PostgREST bằng token quản lý.
//  2. Mở phòng xong thì phòng đó có thật trong bảng, không phải chỉ hiện trên màn.
//  3. Xoá phòng còn agent phải bị chặn, và nói trước cho người dùng biết.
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
  await p.goto('http://localhost:5178/#/phong-ban', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2200);
}

(async () => {
  sql(`delete from phong_ban where ma like 'thu_%'`);
  const b = await chromium.launch({ args: ['--no-sandbox'] });

  // ---------- quản lý: xem được, không sửa được ----------
  let c = await b.newContext({ viewport: { width: 1280, height: 950 } });
  let p = await c.newPage();
  await vao(p, 'ql@ask.vn');

  const chu = await p.locator('body').innerText();
  chot(/SEO/.test(chu) && /Digital Marketing/.test(chu), 'quản lý xem được danh sách phòng');
  chot(await p.locator('input[aria-label="Tên phòng mới"]').count() === 0,
       'quản lý KHÔNG thấy ô mở phòng');
  chot(await p.locator('button[aria-label="Xoá phòng seo"]').count() === 0,
       'quản lý KHÔNG thấy nút xoá');

  // Chặn ở CSDL, không chỉ ẩn nút.
  const thuGhi = await p.evaluate(async () => {
    const { data, error } = await window.__sb.from('phong_ban')
      .insert({ ma: 'thu_lach', ten: 'Lach luat' }).select('ma');
    return { loi: Boolean(error), so: (data || []).length };
  });
  chot(thuGhi.loi || thuGhi.so === 0, 'và CSDL cũng chặn quản lý ghi thẳng');
  chot(sql(`select count(*) from phong_ban where ma='thu_lach'`) === '0',
       'không có phòng lậu nào được tạo');
  await c.close();

  // ---------- quản trị ----------
  c = await b.newContext({ viewport: { width: 1280, height: 1050 } });
  p = await c.newPage();
  await vao(p, 'qt@ask.vn');

  chot(await p.locator('input[aria-label="Tên phòng mới"]').count() === 1,
       'quản trị thấy ô mở phòng');

  await p.fill('input[aria-label="Tên phòng mới"]', 'Chăm sóc khách hàng');
  await p.waitForTimeout(300);
  const goiY = await p.locator('body').innerText();
  chot(/cham_soc_khach_hang/.test(goiY), 'mã phòng sinh từ tên, bỏ dấu tiếng Việt');

  await p.fill('input[aria-label="Mô tả phòng mới"]', 'Thu nghiem');
  await p.click('button:has-text("Mở phòng")');
  await p.waitForTimeout(2500);

  chot(sql(`select count(*) from phong_ban where ma='cham_soc_khach_hang'`) === '1',
       'PHÒNG MỚI CÓ THẬT TRONG CSDL, không chỉ hiện trên màn');
  chot(/Chăm sóc khách hàng/.test(await p.locator('body').innerText()),
       'và hiện lên danh sách');
  chot(/chưa có agent nào/.test(await p.locator('body').innerText()),
       'phòng rỗng được nói rõ là chưa có agent');

  // Ẩn phòng
  await p.click('button[aria-label="Bật tắt phòng cham_soc_khach_hang"]');
  await p.waitForTimeout(2000);
  chot(sql(`select dang_dung from phong_ban where ma='cham_soc_khach_hang'`) === 'f',
       'ẩn phòng ghi xuống CSDL');

  // Xoá phòng rỗng thì được
  await p.click('button[aria-label="Xoá phòng cham_soc_khach_hang"]');
  await p.waitForTimeout(700);
  await p.click('button:has-text("Xoá phòng ban")');
  await p.waitForTimeout(2500);
  chot(sql(`select count(*) from phong_ban where ma='cham_soc_khach_hang'`) === '0',
       'xoá phòng rỗng thì xoá được thật');

  // Xoá phòng CÒN AGENT thì phải báo trước rồi bị chặn
  await p.click('button[aria-label="Xoá phòng seo"]');
  await p.waitForTimeout(700);
  const hop = await p.locator('[role=dialog]').innerText();
  chot(/8/.test(hop) && /chuyển đi trước/.test(hop),
       'hộp xoá nói trước là phòng còn 8 agent', hop.replace(/\n/g, ' ').slice(0, 70));
  await p.click('button:has-text("Xoá phòng ban")');
  await p.waitForTimeout(2500);
  chot(sql(`select count(*) from phong_ban where ma='seo'`) === '1',
       'và CSDL chặn thật: phòng SEO vẫn còn');
  chot(/\S/.test(await p.locator('[role=alert]').first().innerText().catch(() => '')),
       'người dùng được báo vì sao không xoá được');

  await b.close();
  sql(`delete from phong_ban where ma like 'thu_%' or ma='cham_soc_khach_hang'`);
  console.log(hong ? `\n${hong} HỎNG` : '\nTất cả đậu');
  process.exit(hong ? 1 : 0);
})();
