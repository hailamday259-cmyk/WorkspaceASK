// Kiểm dashboard phòng ban.
//
// ĐỪNG CHẠY VỚI SUPABASE THẬT.
//
// Điểm của bộ kiểm này: ĐỐI CHIẾU SỐ TRÊN MÀN VỚI SỐ TRONG CSDL, không đọc
// chữ tĩnh. Một dashboard vẽ ra bốn số đẹp đẽ mà sai thì nhìn không biết —
// nên mỗi con số ở đây đều lấy đáp án từ một câu SQL riêng.
const { chromium } = require('playwright');
const { execSync } = require('child_process');

const P = 'psql -h /tmp -p 54399 -U postgres -d asktest -tAc';
const sql = (s) => execSync(`${P} "${s}"`).toString().trim();

let dau = 0, hong = 0;
const chot = (ok, ten, them = '') => {
  if (ok) { dau++; console.log(`✓ ${ten}${them ? ' — ' + them : ''}`); }
  else { hong++; console.log(`✗ HỎNG ${ten}${them ? ' — ' + them : ''}`); }
};

const soTrongO = (chu, nhan) => {
  // Stat hiện nhãn rồi tới số ngay dưới.
  const m = chu.match(new RegExp(nhan + '\\s*\\n\\s*(\\d+)', 'i'));
  return m ? Number(m[1]) : null;
};

(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const c = await b.newContext({ viewport: { width: 1280, height: 1100 } });
  const p = await c.newPage();

  await p.goto('http://localhost:5178/', { waitUntil: 'domcontentloaded' });
  await p.fill('input[type=email]', 'qt@ask.vn');
  await p.fill('input[type=password]', '123456');
  await p.click('button:has-text("Vào làm việc")');
  await p.waitForTimeout(2500);

  // ---------- màn chọn phòng ----------
  await p.goto('http://localhost:5178/#/phong', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2200);
  const chon = await p.locator('body').innerText();
  chot(/SEO/.test(chon) && /Kinh doanh/.test(chon), 'màn chọn phòng liệt kê các phòng');
  chot(await p.locator('a[href="#/phong/seo"]').count() === 1, 'mỗi phòng có đường dẫn riêng');

  // ---------- dashboard phòng SEO ----------
  await p.click('a[href="#/phong/seo"]');
  await p.waitForTimeout(2500);
  const chu = await p.locator('body').innerText();

  // Bốn ô số, mỗi ô đối chiếu với một câu SQL độc lập.
  const qDangLam = Number(sql(
    `select count(*) from viec where phong_ban_ma='seo' and trang_thai in ('dang_lam','ai_dang_chay')`));
  const qCho = Number(sql(
    `select count(*) from viec where phong_ban_ma='seo' and trang_thai='cho_nguoi'`));
  const qTre = Number(sql(
    `select count(*) from viec where phong_ban_ma='seo' and trang_thai not in ('xong','huy') and han < current_date`));
  const qTuan = Number(sql(
    `select count(*) from viec where phong_ban_ma='seo' and trang_thai='xong' and xong_luc > now()-interval '7 days'`));

  chot(soTrongO(chu, 'Đang làm') === qDangLam, 'ô Đang làm khớp CSDL',
       `màn ${soTrongO(chu, 'Đang làm')} / csdl ${qDangLam}`);
  chot(soTrongO(chu, 'Chờ người') === qCho, 'ô Chờ người khớp CSDL',
       `màn ${soTrongO(chu, 'Chờ người')} / csdl ${qCho}`);
  chot(soTrongO(chu, 'Trễ hạn') === qTre, 'ô Trễ hạn khớp CSDL',
       `màn ${soTrongO(chu, 'Trễ hạn')} / csdl ${qTre}`);
  chot(soTrongO(chu, 'Xong 7 ngày qua') === qTuan, 'ô Xong 7 ngày qua khớp CSDL',
       `màn ${soTrongO(chu, 'Xong 7 ngày qua')} / csdl ${qTuan}`);

  // Biểu đồ cột: đếm hình chữ nhật thật, và tổng ghi bên dưới.
  const soCot = await p.locator('svg[aria-label*="14 ngày"] rect').count();
  chot(soCot > 0, 'biểu đồ cột vẽ ra hình thật, không phải ô trống', `${soCot} khối`);
  const q14 = Number(sql(
    `select count(*) from viec where phong_ban_ma='seo' and trang_thai='xong' and xong_luc::date > current_date-14`));
  chot(new RegExp(`${q14} việc`).test(chu), 'tổng việc 14 ngày khớp CSDL', `csdl ${q14}`);

  // Vòng tròn: phần trăm AI đối chiếu CSDL.
  const ai = Number(sql(`select count(*) from viec where phong_ban_ma='seo' and trang_thai='xong' and tu_agent`));
  const ng = Number(sql(`select count(*) from viec where phong_ban_ma='seo' and trang_thai='xong' and not tu_agent`));
  const pt = Math.round((ai / (ai + ng)) * 100);
  chot(new RegExp(`${pt}%`).test(chu), 'phần trăm AI khớp CSDL', `csdl ${pt}% (${ai} AI / ${ng} người)`);
  chot(new RegExp(`AI chạy: ${ai} việc`).test(chu), 'chú thích ghi rõ số việc AI');

  // Giờ theo agent: tổng giờ của một agent đối chiếu CSDL.
  const gioTech = Number(sql(
    `select coalesce(sum(v.gio_uoc),0) from viec v join chuan_skill c on c.ma=v.chuan_ma
     where v.phong_ban_ma='seo' and c.agent_ma='technical-seo'`));
  chot(new RegExp(`technical-seo[\\s\\S]{0,40}${gioTech}h`).test(chu),
       'giờ của agent technical-seo khớp CSDL', `csdl ${gioTech}h`);

  // Danh sách kẹt: số dòng đối chiếu CSDL.
  const qKet = Number(sql(
    `select count(*) from viec where phong_ban_ma='seo' and trang_thai not in ('xong','huy')
     and (trang_thai='cho_nguoi' or han < current_date)`));
  const soDong = await p.locator('[data-o="ds-ket"] li').count();
  chot(soDong === qKet, 'danh sách kẹt đúng số dòng', `màn ${soDong} / csdl ${qKet}`);
  chot(/hạn \d+\/\d+/.test(chu), 'mỗi việc kẹt hiện hạn, không chỉ tên');

  // Phòng rỗng: phải nói rõ chưa có gì, không hiện biểu đồ trống khó hiểu.
  await p.goto('http://localhost:5178/#/phong/kinh_doanh', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2200);
  const rong = await p.locator('body').innerText();
  chot(/Kinh doanh/.test(rong), 'mở được dashboard phòng rỗng');
  chot(/chưa xong việc nào/i.test(rong), 'phòng rỗng nói rõ chưa xong việc nào');
  chot(/Chưa có việc nào xong/i.test(rong), 'biểu đồ cột rỗng nói rõ, không vẽ hình trống');
  chot(!/NaN/.test(rong), 'không có NaN ở đâu cả');

  await b.close();
  console.log(hong ? `\n${hong} HỎNG` : '\nTất cả đậu');
  process.exit(hong ? 1 : 0);
})();
